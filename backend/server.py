"""
Pub Crawl Optimiser — FastAPI Backend
Wraps the Gurobi solver in a single POST endpoint.
All optimisation logic is identical to the notebook/Streamlit version.
"""

import os

import numpy as np
import pandas as pd
import gurobipy as gp
from gurobipy import GRB
from math import radians
from numpy import sin, cos, arcsin, sqrt
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import requests
from OSMPythonTools.nominatim import Nominatim
from OSMPythonTools.overpass import Overpass, overpassQueryBuilder

app = FastAPI(title="Pub Crawl Optimiser API")

# CORS: comma-separated origins via FRONTEND_ORIGIN env var; "*" in local dev.
_origins_env = os.environ.get("FRONTEND_ORIGIN", "*")
_origins = [o.strip() for o in _origins_env.split(",")] if _origins_env != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def health():
    return {"status": "ok", "service": "pub-crawl-optimiser"}


# ════════════════════════════════════════
# REQUEST / RESPONSE MODELS
# ════════════════════════════════════════
class CrawlRequest(BaseModel):
    postcode: str
    T_max: int = 240          # minutes
    t_pub: int = 20           # minutes per pub
    pace: str = "Normal"      # Leisurely / Normal / Brisk
    walk_pref: str = "Happy to walk"   # Prefer close pubs / Happy to walk / Love exploring
    budget_max: int = 80      # £
    stamina: str = "Standard" # Light night / Standard / Going all in


# ════════════════════════════════════════
# DATA LOADING (unchanged from notebook)
# ════════════════════════════════════════
def load_pub_data(postcode):
    overpass = Overpass()
    nominatim = Nominatim()

    query = overpassQueryBuilder(
        area=nominatim.query('London'),
        elementType=['node', 'way', 'relation'],
        selector='"amenity"="pub"',
        includeGeometry=True,
        out='body'
    )

    result = overpass.query(query)
    data = result.toJSON()
    pubs = {elem["id"]: elem for elem in data["elements"] if elem["type"] == "node"}
    df = pd.json_normalize(data["elements"])
    loc = df.copy()
    loc.columns = [col.replace("tags.", "") for col in loc]
    loc = loc.loc[(loc["type"] == "node").values, :]
    loc = loc[["id", "lat", "lon", "addr:postcode", "food", "name", "cuisine", "opening_hours"]]
    loc_cleaned = loc[loc["name"].notna()]
    pub_id = loc_cleaned["id"].astype(int).tolist()
    coordinates = (
        loc_cleaned[loc_cleaned["id"].isin(pub_id)]
        .set_index("id")[["lat", "lon"]]
        .T.to_dict("list")
    )

    try:
        clean_postcode = postcode.strip().replace(" ", "")
        url = f"https://api.postcodes.io/postcodes/{clean_postcode}"
        response = requests.get(url)
        if response.status_code == 200:
            geo = response.json()
            lat = geo['result']['latitude']
            lon = geo['result']['longitude']
            start_coords = [float(lat), float(lon)]
        else:
            raise ValueError(f"Postcode '{clean_postcode}' not recognized")
    except Exception:
        start_coords = [51.5262, -0.1607]  # Fallback to LBS

    coordinates["start"] = start_coords

    def haversine(l1, l2):
        lat1, lon1 = map(radians, l1)
        lat2, lon2 = map(radians, l2)
        dlat, dlon = lat1 - lat2, lon1 - lon2
        a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
        return 6371 * 2 * arcsin(sqrt(a))

    ids = list(coordinates.keys())
    n_total = len(ids)
    matrix_coord = np.zeros((n_total, n_total))
    for i in range(n_total):
        for j in range(n_total):
            if i != j:
                matrix_coord[i][j] = round(haversine(coordinates[ids[i]], coordinates[ids[j]]), 2)
    dist = pd.DataFrame(matrix_coord, index=ids, columns=ids)
    keep = dist["start"].sort_values().head(101).index
    d = dist.loc[keep, keep].stack().to_dict()
    s = "start"
    N_candidates = keep.tolist()[1:]
    V = N_candidates + [s]
    n = len(N_candidates)
    return {"coordinates": coordinates, "pubs": pubs, "d": d,
            "N_candidates": N_candidates, "s": s, "V": V, "n": n}


# ════════════════════════════════════════
# MODEL (unchanged from notebook)
# ════════════════════════════════════════
def run_model(data, T_max, t_pub, v, budget_max, alpha, beta, gamma, lam):
    N_candidates = data["N_candidates"]
    s = data["s"]; V = data["V"]; d = data["d"]; n = data["n"]; pubs = data["pubs"]
    c = 7; M = 10000; epsilon = 1e-4

    m = gp.Model("Optimal_Pub_Crawl")
    m.Params.OutputFlag = 0
    m.Params.NonConvex = 2
    m.Params.TimeLimit = 60

    x      = m.addVars(V, V, vtype=GRB.BINARY,     name="x")
    y      = m.addVars(V,    vtype=GRB.BINARY,     name="y")
    p      = m.addVars(V,    vtype=GRB.INTEGER,    name="p")
    u      = m.addVars(N_candidates, vtype=GRB.INTEGER, lb=1, ub=n, name="u")
    W      = m.addVar(vtype=GRB.CONTINUOUS, lb=0.0, name="Total_Walked")
    P      = m.addVar(vtype=GRB.INTEGER,    lb=0,   name="Total_Pints")
    C_spend= m.addVar(vtype=GRB.CONTINUOUS, lb=0.0, name="Total_Spend")
    T_time = m.addVar(vtype=GRB.CONTINUOUS, lb=0.0, name="Total_Time")
    P_sq   = m.addVar(vtype=GRB.CONTINUOUS, lb=0.0, name="P_Squared")
    P_sqrt = m.addVar(vtype=GRB.CONTINUOUS, lb=0.0, name="P_Sqrt")
    delta1 = m.addVar(vtype=GRB.BINARY, name="delta1")
    delta2 = m.addVar(vtype=GRB.BINARY, name="delta2")
    delta3 = m.addVar(vtype=GRB.BINARY, name="delta3")

    m.addConstr(W == gp.quicksum(d[i, j] * x[i, j] for i in V for j in V if i != j))
    m.addConstr(P == gp.quicksum(p[i] for i in N_candidates))
    m.addConstr(C_spend == c * P)
    m.addConstr(T_time == (W / v) + t_pub * gp.quicksum(y[i] for i in N_candidates))
    m.addConstr(P_sq == P * P)
    m.addGenConstrPow(P, P_sqrt, 0.5)
    for i in N_candidates:
        m.addConstr(gp.quicksum(x[i, j] for j in V if i != j) == y[i])
        m.addConstr(gp.quicksum(x[j, i] for j in V if i != j) == y[i])
    m.addConstr(gp.quicksum(x[s, j] for j in N_candidates) == 1)
    m.addConstr(gp.quicksum(x[i, s] for i in N_candidates) == 1)
    m.addConstr(y[s] == 1)
    m.addConstr(p[s] == 0)
    for i in N_candidates:
        m.addConstr(p[i] == y[i])
    for i in N_candidates:
        for j in N_candidates:
            if i != j:
                m.addConstr(u[i] - u[j] + n * x[i, j] <= n - 1)
    soft = 0.7 * budget_max
    hard = 0.9 * budget_max
    m.addConstr(C_spend - soft <= M * delta1)
    m.addConstr(C_spend - soft >= epsilon * delta1 - M * (1 - delta1))
    m.addConstr(C_spend - hard <= M * delta2)
    m.addConstr(C_spend - hard >= epsilon * delta2 - M * (1 - delta2))
    m.addConstr(T_time - T_max <= M * delta3)
    m.addConstr(T_time - T_max >= epsilon * delta3 - M * (1 - delta3))
    F   = alpha * W + beta * P_sq
    Phi = -0.5 * (C_spend - soft) * delta1 - 1.0 * (C_spend - hard) * delta2
    Psi = -lam * (T_time - T_max) * delta3
    m.setObjective(gamma * P_sqrt - F + Phi + Psi, GRB.MAXIMIZE)
    m.optimize()

    if m.SolCount == 0:
        return None

    route = []
    current = s
    for _ in range(len(V)):
        try:
            next_loc = [j for j in V if current != j and x[current, j].X > 0.5][0]
        except IndexError:
            break
        if next_loc == s:
            break
        pub_tags = pubs.get(next_loc, {}).get("tags", {})
        pub_name = pub_tags.get("name", f"Pub {next_loc}")
        food_info = pub_tags.get("food", "Not specified")
        cuisine_info = pub_tags.get("cuisine", "Traditional")
        route.append({
            "stop": len(route) + 1, "id": next_loc, "name": pub_name,
            "food": food_info, "cuisine": cuisine_info, "pints": int(p[next_loc].X)
        })
        current = next_loc

    return {
        "obj": round(m.objVal, 2), "pubs_visited": len(route), "pints": int(P.X),
        "distance": round(W.X, 2), "spend": round(C_spend.X, 2),
        "time": round(T_time.X, 1), "route": route,
    }


# ════════════════════════════════════════
# API ENDPOINT
# ════════════════════════════════════════
@app.post("/api/optimise")
def optimise(req: CrawlRequest):
    # Map UI choices to model parameters
    v = {"Leisurely": 0.05, "Normal": 0.08, "Brisk": 0.12}.get(req.pace, 0.08)
    alpha = {"Prefer close pubs": 1.5, "Happy to walk": 0.5, "Love exploring": 0.1}.get(req.walk_pref, 0.5)
    beta = {"Light night": 1.5, "Standard": 0.75, "Going all in": 0.2}.get(req.stamina, 0.75)
    gamma = 30.0
    lam = 5.0

    # Load pub data
    try:
        data = load_pub_data(req.postcode)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to load pub data: {e}")

    # Run solver
    result = run_model(
        data, T_max=req.T_max, t_pub=req.t_pub, v=v,
        budget_max=req.budget_max, alpha=alpha, beta=beta, gamma=gamma, lam=lam,
    )

    if result is None:
        raise HTTPException(status_code=404, detail="No route found — try increasing time or budget.")

    # Build response with coordinates
    coords = data["coordinates"]
    s = data["s"]
    route_export = []
    for stop in result["route"]:
        loc_id = stop["id"]
        loc_coords = coords.get(loc_id, [0, 0])
        pub_tags = data["pubs"].get(loc_id, {}).get("tags", {})
        house_num = pub_tags.get("addr:housenumber", "")
        street = pub_tags.get("addr:street", "")
        postcode_tag = pub_tags.get("addr:postcode", "")
        street_line = " ".join(filter(None, [house_num, street]))
        address = ", ".join(filter(None, [street_line, postcode_tag]))
        route_export.append({
            "stop": stop["stop"],
            "name": stop["name"],
            "address": address,
            "pints": stop["pints"],
            "cuisine": stop.get("cuisine", "Traditional"),
            "food": stop.get("food", "Not specified"),
            "lat": loc_coords[0],
            "lng": loc_coords[1],
        })

    return {
        "postcode": req.postcode,
        "start": {"lat": coords[s][0], "lng": coords[s][1]},
        "stats": {
            "pubs_visited": result["pubs_visited"],
            "pints": result["pints"],
            "distance_km": result["distance"],
            "time_min": result["time"],
            "spend": result["spend"],
            "happiness": result["obj"],
        },
        "params": {"alpha": alpha, "beta": beta, "gamma": gamma},
        "route": route_export,
    }


@app.get("/api/health")
def health():
    return {"status": "ok"}
