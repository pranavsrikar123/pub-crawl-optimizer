import { useState, useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import { MAPBOX_TOKEN, API_BASE } from "./config.js";

// ═══════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════
const getFatigueColor = (idx, total) => {
  const t = total <= 1 ? 0 : idx / (total - 1);
  if (t < 0.35) return "#2ecc71";
  if (t < 0.65) return "#f39c12";
  return "#e74c3c";
};

const lerp = (a, b, t) => a + (b - a) * t;

// ═══════════════════════════════════════
// OPTION BUTTON
// ═══════════════════════════════════════
function OptionBtn({ label, selected, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "8px 14px",
        borderRadius: 9,
        border: selected ? "1.5px solid #1a1a18" : "1.5px solid #e5e5e3",
        background: selected ? "#1a1a18" : "#fff",
        color: selected ? "#fff" : "#888",
        fontSize: 12.5,
        fontWeight: 600,
        cursor: "pointer",
        transition: "all 0.15s ease",
        fontFamily: "inherit",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </button>
  );
}

// ═══════════════════════════════════════
// INPUT PAGE
// ═══════════════════════════════════════
function InputPage({ onSubmit, loading }) {
  const [postcode, setPostcode] = useState("");
  const [T_max, setTMax] = useState(240);
  const [t_pub, setTPub] = useState(20);
  const [pace, setPace] = useState("Normal");
  const [walk_pref, setWalkPref] = useState("Happy to walk");
  const [budget_max, setBudget] = useState(80);
  const [stamina, setStamina] = useState("Standard");
  const [vis, setVis] = useState(false);

  useEffect(() => {
    setTimeout(() => setVis(true), 60);
  }, []);

  const handleSubmit = () => {
    if (!postcode.trim()) return;
    onSubmit({ postcode, T_max, t_pub, pace, walk_pref, budget_max, stamina });
  };

  const labelStyle = {
    fontSize: 9.5,
    fontWeight: 700,
    letterSpacing: "0.13em",
    textTransform: "uppercase",
    color: "#b5b5b0",
    marginBottom: 8,
    display: "block",
  };

  const sectionStyle = {
    marginBottom: 28,
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "#f5f5f3",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 520,
          opacity: vis ? 1 : 0,
          transform: vis ? "translateY(0)" : "translateY(24px)",
          transition: "all 0.7s cubic-bezier(0.16,1,0.3,1)",
        }}
      >
        {/* Title */}
        <div style={{ marginBottom: 40 }}>
          <div style={{ ...labelStyle, marginBottom: 10, fontSize: 10 }}>
            Pub Crawl Optimiser
          </div>
          <h1
            style={{
              fontSize: 40,
              fontWeight: 400,
              fontFamily: "'Instrument Serif', Georgia, serif",
              letterSpacing: "-0.02em",
              margin: 0,
              lineHeight: 1.1,
            }}
          >
            Plan your crawl
          </h1>
          <p style={{ fontSize: 13.5, color: "#aaa", marginTop: 8, lineHeight: 1.5 }}>
            Enter your starting postcode and preferences. The solver will find
            the optimal route through London's pubs.
          </p>
        </div>

        {/* Postcode */}
        <div style={sectionStyle}>
          <label style={labelStyle}>Starting postcode</label>
          <input
            type="text"
            value={postcode}
            onChange={(e) => setPostcode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder="e.g. NW8 8TE"
            style={{
              width: "100%",
              padding: "14px 16px",
              border: "1.5px solid #e5e5e3",
              borderRadius: 12,
              fontSize: 15,
              fontWeight: 500,
              fontFamily: "inherit",
              background: "#fff",
              color: "#1a1a18",
              outline: "none",
              transition: "border-color 0.2s",
            }}
            onFocus={(e) => (e.target.style.borderColor = "#1a1a18")}
            onBlur={(e) => (e.target.style.borderColor = "#e5e5e3")}
          />
        </div>

        {/* Time & Pace */}
        <div style={sectionStyle}>
          <label style={labelStyle}>Time available</label>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <input
              type="range"
              min={60}
              max={480}
              step={30}
              value={T_max}
              onChange={(e) => setTMax(Number(e.target.value))}
              style={{ flex: 1, accentColor: "#1a1a18" }}
            />
            <span style={{ fontSize: 13, fontWeight: 600, minWidth: 55, textAlign: "right" }}>
              {T_max} min
            </span>
          </div>
          <label style={labelStyle}>Walking pace</label>
          <div style={{ display: "flex", gap: 8 }}>
            {["Leisurely", "Normal", "Brisk"].map((p) => (
              <OptionBtn key={p} label={p} selected={pace === p} onClick={() => setPace(p)} />
            ))}
          </div>
        </div>

        {/* Pub style */}
        <div style={sectionStyle}>
          <label style={labelStyle}>Time per pub</label>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <input
              type="range"
              min={15}
              max={60}
              step={5}
              value={t_pub}
              onChange={(e) => setTPub(Number(e.target.value))}
              style={{ flex: 1, accentColor: "#1a1a18" }}
            />
            <span style={{ fontSize: 13, fontWeight: 600, minWidth: 55, textAlign: "right" }}>
              {t_pub} min
            </span>
          </div>
          <label style={labelStyle}>Walking tolerance</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["Prefer close pubs", "Happy to walk", "Love exploring"].map((w) => (
              <OptionBtn key={w} label={w} selected={walk_pref === w} onClick={() => setWalkPref(w)} />
            ))}
          </div>
        </div>

        {/* Budget & Stamina */}
        <div style={sectionStyle}>
          <label style={labelStyle}>Budget</label>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <input
              type="range"
              min={20}
              max={200}
              step={10}
              value={budget_max}
              onChange={(e) => setBudget(Number(e.target.value))}
              style={{ flex: 1, accentColor: "#1a1a18" }}
            />
            <span style={{ fontSize: 13, fontWeight: 600, minWidth: 55, textAlign: "right" }}>
              £{budget_max}
            </span>
          </div>
          <label style={labelStyle}>Drinking stamina</label>
          <div style={{ display: "flex", gap: 8 }}>
            {["Light night", "Standard", "Going all in"].map((s) => (
              <OptionBtn key={s} label={s} selected={stamina === s} onClick={() => setStamina(s)} />
            ))}
          </div>
        </div>

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={loading || !postcode.trim()}
          style={{
            width: "100%",
            padding: "15px",
            borderRadius: 12,
            border: "none",
            background: loading ? "#999" : "#1a1a18",
            color: "#fff",
            fontSize: 14.5,
            fontWeight: 600,
            fontFamily: "inherit",
            cursor: loading ? "wait" : "pointer",
            transition: "all 0.2s ease",
            marginTop: 4,
            opacity: !postcode.trim() ? 0.4 : 1,
          }}
        >
          {loading ? "Optimising..." : "Plan my crawl"}
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// LOADING PAGE
// ═══════════════════════════════════════
function LoadingPage({ postcode }) {
  const [dots, setDots] = useState("");
  const [step, setStep] = useState(0);
  const steps = [
    "Fetching pubs near " + postcode,
    "Building distance matrix",
    "Running Gurobi solver",
    "Finding your optimal route",
  ];

  useEffect(() => {
    const dotInterval = setInterval(() => {
      setDots((d) => (d.length >= 3 ? "" : d + "."));
    }, 500);
    const stepInterval = setInterval(() => {
      setStep((s) => Math.min(s + 1, steps.length - 1));
    }, 8000);
    return () => {
      clearInterval(dotInterval);
      clearInterval(stepInterval);
    };
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: 20,
        background: "#f5f5f3",
      }}
    >
      {/* Animated beer glass */}
      <div style={{ fontSize: 48, animation: "pulse 1.5s ease-in-out infinite" }}>🍺</div>
      <div>
        <div style={{ fontSize: 16, fontWeight: 600, textAlign: "center", marginBottom: 6 }}>
          {steps[step]}{dots}
        </div>
        <div style={{ fontSize: 12, color: "#aaa", textAlign: "center" }}>
          This usually takes 30–60 seconds
        </div>
      </div>
      {/* Progress bar */}
      <div
        style={{
          width: 200,
          height: 3,
          background: "#e8e8e5",
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            background: "linear-gradient(90deg, transparent, #1a1a18, transparent)",
            backgroundSize: "200% 100%",
            animation: "shimmer 1.5s infinite",
          }}
        />
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// STAT CARD
// ═══════════════════════════════════════
function StatCard({ label, value, unit, delay }) {
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVis(true), delay);
    return () => clearTimeout(t);
  }, [delay]);

  return (
    <div
      style={{
        opacity: vis ? 1 : 0,
        transform: vis ? "translateY(0)" : "translateY(16px)",
        transition: "all 0.55s cubic-bezier(0.16,1,0.3,1)",
        background: "#fff",
        border: "1px solid #e8e8e5",
        borderRadius: 14,
        padding: "20px 16px 16px",
        flex: 1,
        minWidth: 0,
      }}
    >
      <div
        style={{
          fontSize: 9.5,
          fontWeight: 700,
          letterSpacing: "0.13em",
          textTransform: "uppercase",
          color: "#b5b5b0",
          marginBottom: 7,
        }}
      >
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
        <span
          style={{
            fontSize: 28,
            fontWeight: 400,
            fontFamily: "'Instrument Serif', Georgia, serif",
            color: "#1a1a18",
            letterSpacing: "-0.03em",
            lineHeight: 1,
          }}
        >
          {value}
        </span>
        {unit && (
          <span style={{ fontSize: 11.5, color: "#aaa", fontWeight: 500 }}>
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// STOP ROW
// ═══════════════════════════════════════
function StopRow({ stop, index, total, isActive, onClick }) {
  const [vis, setVis] = useState(false);
  const color = getFatigueColor(index, total);

  useEffect(() => {
    const t = setTimeout(() => setVis(true), 900 + index * 120);
    return () => clearTimeout(t);
  }, [index]);

  return (
    <div
      onClick={onClick}
      style={{
        opacity: vis ? 1 : 0,
        transform: vis ? "translateX(0)" : "translateX(-10px)",
        transition: "all 0.45s cubic-bezier(0.16,1,0.3,1)",
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "12px 14px",
        borderRadius: 11,
        cursor: "pointer",
        background: isActive ? "#fafaf7" : "transparent",
        border: isActive ? `1.5px solid ${color}30` : "1.5px solid transparent",
      }}
      onMouseEnter={(e) => {
        if (!isActive) e.currentTarget.style.background = "#fafaf7";
      }}
      onMouseLeave={(e) => {
        if (!isActive) e.currentTarget.style.background = "transparent";
      }}
    >
      <div
        style={{
          width: 30, height: 30, borderRadius: "50%",
          background: isActive ? color : "#fff",
          border: `2.5px solid ${color}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 12.5, fontWeight: 700,
          color: isActive ? "#fff" : color,
          flexShrink: 0, transition: "all 0.25s ease",
        }}
      >
        {stop.stop}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13.5, fontWeight: 600, color: "#1a1a18",
          whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        }}>
          {stop.name}
        </div>
        {stop.address && (
          <div style={{ fontSize: 11, color: "#b0b0ab", marginTop: 1.5 }}>
            {stop.address}
          </div>
        )}
        <div style={{ fontSize: 11, color: "#b0b0ab", marginTop: 1.5 }}>
          {stop.cuisine !== "Traditional" && stop.cuisine ? stop.cuisine + " · " : ""}
          {stop.food === "yes" ? "Serves food" : "Drinks only"}
        </div>
      </div>
      <div style={{ fontSize: 16, flexShrink: 0, opacity: 0.7 }}>
        {"🍺".repeat(stop.pints)}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// MAP VIEW
// ═══════════════════════════════════════
function MapView({ data, activeStop, onStopClick }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const allPts = [
      [data.start.lng, data.start.lat],
      ...data.route.map((s) => [s.lng, s.lat]),
    ];
    const lngs = allPts.map((p) => p[0]);
    const lats = allPts.map((p) => p[1]);

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/light-v11",
      center: [(Math.min(...lngs) + Math.max(...lngs)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2],
      zoom: 13,
      pitch: 0,
      attributionControl: false,
    });

    map.fitBounds(
      [[Math.min(...lngs) - 0.004, Math.min(...lats) - 0.004],
       [Math.max(...lngs) + 0.004, Math.max(...lats) + 0.004]],
      { padding: 60, duration: 0 }
    );
    mapRef.current = map;

    map.on("load", () => {
      const pts = [
        data.start,
        ...data.route.map((s) => ({ lat: s.lat, lng: s.lng })),
        data.start,
      ];
      const segments = pts.slice(0, -1).map((from, i) => ({
        from, to: pts[i + 1],
        color: getFatigueColor(i, pts.length - 1),
      }));

      segments.forEach((seg, i) => {
        map.addSource(`seg-${i}`, {
          type: "geojson",
          data: {
            type: "Feature",
            geometry: { type: "LineString", coordinates: [[seg.from.lng, seg.from.lat]] },
          },
        });
        map.addLayer({
          id: `seg-line-${i}`, type: "line", source: `seg-${i}`,
          paint: { "line-color": seg.color, "line-width": 4.5, "line-opacity": 0.85 },
          layout: { "line-cap": "round", "line-join": "round" },
        });
        map.addLayer({
          id: `seg-arrow-${i}`, type: "symbol", source: `seg-${i}`,
          layout: {
            "symbol-placement": "line", "symbol-spacing": 50,
            "text-field": "▸", "text-size": 20,
            "text-keep-upright": false, "text-rotation-alignment": "map",
            "text-allow-overlap": true, "text-ignore-placement": true,
          },
          paint: { "text-color": seg.color, "text-opacity": 0.7 },
        });
      });

      // Start marker
      const startEl = document.createElement("div");
      startEl.innerHTML = `<div style="width:36px;height:36px;border-radius:50%;background:#1a1a18;border:3px solid #fff;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 14px rgba(0,0,0,0.3);font-size:15px;color:#fff;">⌂</div>`;
      new mapboxgl.Marker({ element: startEl }).setLngLat([data.start.lng, data.start.lat]).addTo(map);

      // Pub markers
      data.route.forEach((stop, i) => {
        const color = getFatigueColor(i, data.route.length);
        const el = document.createElement("div");
        el.innerHTML = `<div style="width:30px;height:30px;border-radius:50%;background:#fff;border:2.5px solid ${color};display:flex;align-items:center;justify-content:center;box-shadow:0 2px 10px rgba(0,0,0,0.15);font-size:12.5px;font-weight:700;color:${color};cursor:pointer;opacity:0;transform:scale(0.4);transition:all 0.5s cubic-bezier(0.34,1.56,0.64,1);font-family:'DM Sans',sans-serif;">${stop.stop}</div>`;
        el.addEventListener("click", () => onStopClick(i));
        const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 20 })
          .setLngLat([stop.lng, stop.lat])
          .setHTML(
            `<div style="font-family:'DM Sans',sans-serif;padding:2px 0;">` +
            `<div style="font-weight:700;font-size:13px;color:#1a1a18;">${stop.stop}. ${stop.name}</div>` +
            (stop.address ? `<div style="font-size:11px;color:#888;margin-top:3px;">${stop.address}</div>` : "") +
            `</div>`
          );
        el.addEventListener("mouseenter", () => popup.addTo(map));
        el.addEventListener("mouseleave", () => popup.remove());
        const marker = new mapboxgl.Marker({ element: el }).setLngLat([stop.lng, stop.lat]).addTo(map);
        markersRef.current.push({ marker, el: el.firstChild });
      });

      // Animate segments
      let segIdx = 0, progress = 0;
      const SPEED = 0.04;
      const animate = () => {
        if (segIdx >= segments.length) return;
        progress += SPEED;
        if (progress > 1) progress = 1;
        const seg = segments[segIdx];
        map.getSource(`seg-${segIdx}`).setData({
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: [
              [seg.from.lng, seg.from.lat],
              [lerp(seg.from.lng, seg.to.lng, progress), lerp(seg.from.lat, seg.to.lat, progress)],
            ],
          },
        });
        if (progress >= 1) {
          if (segIdx < markersRef.current.length) {
            const m = markersRef.current[segIdx].el;
            m.style.opacity = "1";
            m.style.transform = "scale(1)";
          }
          segIdx++;
          progress = 0;
        }
        if (segIdx < segments.length) requestAnimationFrame(animate);
      };
      setTimeout(() => requestAnimationFrame(animate), 500);
    });

    return () => { map.remove(); mapRef.current = null; markersRef.current = []; };
  }, [data]);

  // Active stop highlight
  useEffect(() => {
    markersRef.current.forEach((m, i) => {
      const el = m.el;
      if (el.style.opacity === "0") return;
      if (i === activeStop) {
        el.style.transform = "scale(1.35)";
        el.style.boxShadow = "0 4px 18px rgba(0,0,0,0.28)";
      } else {
        el.style.transform = "scale(1)";
        el.style.boxShadow = "0 2px 10px rgba(0,0,0,0.15)";
      }
    });
    if (activeStop !== null && mapRef.current && data.route[activeStop]) {
      mapRef.current.easeTo({
        center: [data.route[activeStop].lng, data.route[activeStop].lat],
        zoom: 15.5, duration: 600,
      });
    }
  }, [activeStop, data]);

  return <div ref={containerRef} style={{ width: "100%", height: "100%", borderRadius: 16, overflow: "hidden" }} />;
}

// ═══════════════════════════════════════
// RESULTS PAGE
// ═══════════════════════════════════════
function ResultsPage({ data, onReset }) {
  const [activeStop, setActiveStop] = useState(null);
  const [titleVis, setTitleVis] = useState(false);
  const s = data.stats;

  useEffect(() => {
    setTimeout(() => setTitleVis(true), 80);
  }, []);

  const tokenMissing = MAPBOX_TOKEN === "YOUR_MAPBOX_TOKEN_HERE";

  return (
    <div style={{ minHeight: "100vh", background: "#f5f5f3" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "44px 36px 0" }}>
        <div
          style={{
            opacity: titleVis ? 1 : 0,
            transform: titleVis ? "translateY(0)" : "translateY(18px)",
            transition: "all 0.65s cubic-bezier(0.16,1,0.3,1)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{
                fontSize: 10, fontWeight: 700, letterSpacing: "0.14em",
                textTransform: "uppercase", color: "#b5b5b0", marginBottom: 8,
              }}>
                Optimal Route Found
              </div>
              <h1 style={{
                fontSize: 44, fontWeight: 400,
                fontFamily: "'Instrument Serif', Georgia, serif",
                letterSpacing: "-0.02em", margin: "0 0 6px 0", lineHeight: 1.05,
              }}>
                Your Pub Crawl
              </h1>
              <p style={{ fontSize: 13.5, color: "#aaa", margin: "0 0 30px 0" }}>
                From {data.postcode}&ensp;·&ensp;{s.pubs_visited} stops&ensp;·&ensp;{s.distance_km} km&ensp;·&ensp;{Math.round(s.time_min)} min
              </p>
            </div>
            <button
              onClick={onReset}
              style={{
                padding: "9px 18px", borderRadius: 10,
                border: "1.5px solid #e5e5e3", background: "#fff",
                color: "#888", fontSize: 12.5, fontWeight: 600,
                cursor: "pointer", fontFamily: "inherit",
                transition: "all 0.15s",
                marginTop: 8,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#1a1a18"; e.currentTarget.style.color = "#1a1a18"; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e5e5e3"; e.currentTarget.style.color = "#888"; }}
            >
              New crawl
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 28 }}>
          <StatCard label="Pubs" value={s.pubs_visited} delay={180} />
          <StatCard label="Pints" value={s.pints} delay={290} />
          <StatCard label="Walk" value={s.distance_km} unit="km" delay={400} />
          <StatCard label="Time" value={Math.round(s.time_min)} unit="min" delay={510} />
          <StatCard label="Spend" value={`£${s.spend}`} delay={620} />
          <StatCard label="Score" value={s.happiness} delay={730} />
        </div>
      </div>

      <div style={{
        maxWidth: 1100, margin: "0 auto", padding: "0 36px 60px",
        display: "grid", gridTemplateColumns: "1fr 320px", gap: 16, minHeight: 520,
      }}>
        <div style={{
          background: "#fff", borderRadius: 18, border: "1px solid #e8e8e5",
          overflow: "hidden", position: "relative", minHeight: 500,
        }}>
          {tokenMissing ? (
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              height: "100%", flexDirection: "column", gap: 10, color: "#aaa", padding: 40, textAlign: "center",
            }}>
              <div style={{ fontSize: 36 }}>🗺️</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: "#888" }}>Mapbox token needed</div>
              <div style={{ fontSize: 12, lineHeight: 1.6, maxWidth: 280 }}>
                Open <code style={{ background: "#f0f0ed", padding: "2px 6px", borderRadius: 4, fontSize: 11 }}>src/config.js</code> and paste your token
              </div>
            </div>
          ) : (
            <MapView data={data} activeStop={activeStop} onStopClick={(i) => setActiveStop(activeStop === i ? null : i)} />
          )}
          <div style={{
            position: "absolute", bottom: 14, left: 14,
            display: "flex", gap: 14,
            background: "rgba(255,255,255,0.88)", backdropFilter: "blur(10px)",
            padding: "7px 14px", borderRadius: 10, fontSize: 10, fontWeight: 600, color: "#999",
          }}>
            {[{ c: "#2ecc71", l: "Energised" }, { c: "#f39c12", l: "Tiring" }, { c: "#e74c3c", l: "Struggling" }].map((x) => (
              <div key={x.l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: x.c }} />
                {x.l}
              </div>
            ))}
          </div>
        </div>

        <div className="stop-list" style={{
          background: "#fff", borderRadius: 18, border: "1px solid #e8e8e5",
          padding: "18px 6px 12px", overflowY: "auto", maxHeight: 560,
        }}>
          <div style={{
            fontSize: 9.5, fontWeight: 700, letterSpacing: "0.13em",
            textTransform: "uppercase", color: "#b5b5b0", padding: "0 14px", marginBottom: 8,
          }}>
            Stop by stop
          </div>
          {data.route.map((stop, i) => (
            <StopRow key={stop.stop} stop={stop} index={i} total={data.route.length}
              isActive={activeStop === i} onClick={() => setActiveStop(activeStop === i ? null : i)} />
          ))}
          <div style={{
            display: "flex", alignItems: "center", gap: 14,
            padding: "12px 14px", opacity: 0.4, fontSize: 12.5, color: "#999",
          }}>
            <div style={{
              width: 30, height: 30, borderRadius: "50%", background: "#1a1a18",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 13, color: "#fff", flexShrink: 0,
            }}>⌂</div>
            Return to start
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════
// MAIN APP — STATE MACHINE
// ═══════════════════════════════════════
export default function App() {
  // "input" | "loading" | "results" | "error"
  const [page, setPage] = useState("input");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loadingPostcode, setLoadingPostcode] = useState("");

  const handleSubmit = async (params) => {
    setPage("loading");
    setLoadingPostcode(params.postcode);
    setError("");

    try {
      const res = await fetch(`${API_BASE}/api/optimise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Server error (${res.status})`);
      }

      const data = await res.json();
      setResult(data);
      setPage("results");
    } catch (e) {
      setError(e.message);
      setPage("error");
    }
  };

  const handleReset = () => {
    setResult(null);
    setPage("input");
  };

  if (page === "loading") {
    return <LoadingPage postcode={loadingPostcode} />;
  }

  if (page === "results" && result) {
    return <ResultsPage data={result} onReset={handleReset} />;
  }

  if (page === "error") {
    return (
      <div style={{
        minHeight: "100vh", display: "flex", alignItems: "center",
        justifyContent: "center", flexDirection: "column", gap: 16,
        background: "#f5f5f3", padding: 24,
      }}>
        <div style={{ fontSize: 36 }}>😔</div>
        <div style={{ fontSize: 15, fontWeight: 600, textAlign: "center" }}>Something went wrong</div>
        <div style={{ fontSize: 13, color: "#999", textAlign: "center", maxWidth: 400 }}>{error}</div>
        <button
          onClick={handleReset}
          style={{
            padding: "11px 24px", borderRadius: 10, border: "none",
            background: "#1a1a18", color: "#fff", fontSize: 13.5,
            fontWeight: 600, cursor: "pointer", fontFamily: "inherit", marginTop: 8,
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return <InputPage onSubmit={handleSubmit} loading={page === "loading"} />;
}
