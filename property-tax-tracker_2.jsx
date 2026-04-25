import { useState, useMemo, useRef, useCallback, useEffect } from "react";

/* ── Constants ─────────────────────────────────────────────────────────── */
const CATEGORIES = [
  "Council Rates","Water & Sewerage","Insurance","Property Management",
  "Repairs & Maintenance","Strata/Body Corporate","Mortgage Interest",
  "Accounting & Legal","Pest Control","Gardening/Cleaning","Advertising","Other"
];
const CAT_COLORS = {
  "Council Rates":"#e07b39","Water & Sewerage":"#4fa3c7","Insurance":"#9b6fcf",
  "Property Management":"#e0943a","Repairs & Maintenance":"#e05252",
  "Strata/Body Corporate":"#4db89a","Mortgage Interest":"#e0b23a",
  "Accounting & Legal":"#7ba8e0","Pest Control":"#a0c469",
  "Gardening/Cleaning":"#5dc47a","Advertising":"#d46fa8","Other":"#888"
};
const TAX_YEARS = [
  "2023–24","2024–25","2025–26","2026–27","2027–28",
  "2028–29","2029–30","2030–31","2031–32","2032–33",
  "2033–34","2034–35","2035–36"
];
const uid = () => Math.random().toString(36).slice(2,9);
const fmt = n => new Intl.NumberFormat("en-AU",{style:"currency",currency:"AUD"}).format(n||0);

const SEED_PROPS = [
  {id:"p1",name:"12 Maple St, Brunswick",address:"Brunswick VIC 3056"},
  {id:"p2",name:"4/88 Beach Rd, Bondi",address:"Bondi NSW 2026"},
];
const SEED_BILLS = [
  {id:"sb1",propertyId:"p1",category:"Council Rates",description:"Q1 Rates",amount:620,date:"2025-07-15",taxYear:"2025–26",deductible:true,receipts:[]},
  {id:"sb2",propertyId:"p1",category:"Insurance",description:"Annual landlord insurance",amount:1140,date:"2025-08-02",taxYear:"2025–26",deductible:true,receipts:[]},
  {id:"sb3",propertyId:"p2",category:"Strata/Body Corporate",description:"Q1 levies",amount:980,date:"2025-07-20",taxYear:"2025–26",deductible:true,receipts:[]},
  {id:"sb4",propertyId:"p2",category:"Repairs & Maintenance",description:"Plumbing repair",amount:340,date:"2025-09-10",taxYear:"2025–26",deductible:true,receipts:[]},
];

/* ── Shared storage helpers ─────────────────────────────────────────────── */
const STORE_KEY = "propertyledger-data";
async function loadStore() {
  try {
    const r = await window.storage.get(STORE_KEY, true);
    if (r?.value) return JSON.parse(r.value);
  } catch {}
  return null;
}
async function saveStore(data) {
  try { await window.storage.set(STORE_KEY, JSON.stringify(data), true); } catch {}
}

/* ── Styles ─────────────────────────────────────────────────────────────── */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;600;700&family=JetBrains+Mono:wght@400;500&family=Outfit:wght@300;400;500;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
:root{
  --bg:#0c0e14;--surface:#13151f;--card:#181b27;--border:#21253a;
  --gold:#c9a84c;--gold2:#e2c46a;--text:#e4ddd2;--muted:#6b7280;
  --red:#e05252;--green:#4db89a;
}
body{background:var(--bg);color:var(--text);font-family:'Outfit',sans-serif}
::-webkit-scrollbar{width:5px}::-webkit-scrollbar-track{background:var(--surface)}::-webkit-scrollbar-thumb{background:#2a2e45;border-radius:3px}
.app{min-height:100vh;display:flex;flex-direction:column}
.nav{display:flex;align-items:center;gap:6px;padding:0 28px;height:60px;border-bottom:1px solid var(--border);background:var(--surface)}
.logo-block{display:flex;flex-direction:column;gap:5px;margin-right:18px;flex-shrink:0}
.logo{font-family:'Cormorant Garamond',serif;font-size:20px;font-weight:700;letter-spacing:-.02em;color:var(--gold);white-space:nowrap;line-height:1}
.logo span{color:var(--text);font-weight:400}
.navbtn{background:none;border:none;color:var(--muted);cursor:pointer;font-family:'Outfit',sans-serif;font-size:13px;font-weight:500;padding:8px 14px;border-radius:6px;letter-spacing:.03em;transition:all .15s}
.navbtn:hover{color:var(--text);background:#1e2235}
.navbtn.on{color:var(--gold);background:#1c1a0e}
.spacer{flex:1}
.main{flex:1;max-width:1120px;width:100%;margin:0 auto;padding:32px 24px}
.card{background:var(--card);border:1px solid var(--border);border-radius:14px}
.stat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:28px}
.stat{background:linear-gradient(135deg,#181b27 0%,#13151f 100%);border:1px solid var(--border);border-radius:14px;padding:20px 24px}
.stat-label{font-size:11px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:8px}
.stat-val{font-family:'Cormorant Garamond',serif;font-size:28px;font-weight:700;letter-spacing:-.02em}
.stat-sub{font-size:12px;color:var(--muted);margin-top:4px}
.filters{display:flex;gap:10px;margin-bottom:22px;flex-wrap:wrap;align-items:center}
.sel{background:var(--card);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 13px;font-family:'Outfit',sans-serif;font-size:13px;outline:none;cursor:pointer}
.sel option{background:var(--card)}
.btn{border:none;border-radius:8px;cursor:pointer;font-family:'Outfit',sans-serif;font-weight:600;font-size:13px;padding:9px 18px;transition:all .18s;letter-spacing:.02em;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
.btn-gold{background:var(--gold);color:#0c0e14}.btn-gold:hover{background:var(--gold2);transform:translateY(-1px)}
.btn-ghost{background:none;border:1px solid var(--border);color:var(--muted)}.btn-ghost:hover{border-color:var(--gold);color:var(--gold)}
.btn-icon{background:none;border:none;cursor:pointer;color:var(--muted);padding:6px;border-radius:6px;transition:all .15s;display:inline-flex;align-items:center;justify-content:center;font-size:15px}
.btn-icon:hover{background:#1e2235;color:var(--text)}
.btn-danger{background:none;border:1px solid #3a1818;color:var(--red);border-radius:6px;padding:5px 12px;font-family:'Outfit',sans-serif;font-size:12px;cursor:pointer;transition:all .15s}
.btn-danger:hover{background:#3a1818}
.bills-wrap{background:var(--card);border:1px solid var(--border);border-radius:14px;overflow:hidden}
.bill-head{display:grid;grid-template-columns:2fr 1.3fr 1.2fr 90px 80px 120px;gap:12px;padding:12px 20px;border-bottom:1px solid var(--border);background:#13151f}
.bill-row{display:grid;grid-template-columns:2fr 1.3fr 1.2fr 90px 80px 120px;align-items:center;gap:12px;padding:14px 20px;border-bottom:1px solid var(--border);transition:background .15s}
.bill-row:last-child{border-bottom:none}
.bill-row:hover{background:#1a1e2e}
.col-h{font-size:11px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.tag{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:20px;font-size:11px;font-weight:500}
.receipt-strip{display:flex;gap:7px;flex-wrap:wrap}
.receipt-thumb{width:44px;height:44px;border-radius:7px;object-fit:cover;border:1px solid var(--border);cursor:pointer;transition:transform .15s}
.receipt-thumb:hover{transform:scale(1.1);border-color:var(--gold)}
.overlay{position:fixed;inset:0;background:#00000099;z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(4px)}
.modal{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:30px;width:100%;max-width:560px;max-height:92vh;overflow-y:auto;position:relative}
.modal-title{font-family:'Cormorant Garamond',serif;font-size:22px;font-weight:700;margin-bottom:22px}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.form-full{grid-column:1/-1}
.label{display:block;font-size:11px;font-weight:500;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin-bottom:5px}
.inp{background:#1a1e2e;border:1px solid var(--border);border-radius:8px;color:var(--text);padding:10px 13px;font-family:'Outfit',sans-serif;font-size:14px;width:100%;outline:none;transition:border .15s}
.inp:focus{border-color:#c9a84c55}
.inp option{background:#1a1e2e}
.toggle-row{display:flex;align-items:center;gap:10px;padding:8px 0}
.toggle{width:40px;height:22px;border-radius:11px;border:none;cursor:pointer;position:relative;transition:background .2s;flex-shrink:0}
.toggle::after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s}
.toggle.on{background:var(--gold)}.toggle.on::after{transform:translateX(18px)}
.toggle.off{background:#2a2e45}
.cam-modal{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:24px;width:100%;max-width:520px;position:relative}
.cam-video{width:100%;border-radius:10px;background:#000;aspect-ratio:4/3;object-fit:cover;display:block}
.receipt-viewer-img{max-width:640px;width:100%;border-radius:14px;overflow:hidden;position:relative;background:#000}
.receipt-viewer-img img{width:100%;max-height:80vh;object-fit:contain;display:block}
.bar-row{display:flex;align-items:center;gap:12px;margin-bottom:10px}
.bar-label{font-size:12px;color:var(--muted);width:155px;flex-shrink:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar-track{flex:1;height:7px;background:#1e2235;border-radius:4px;overflow:hidden}
.bar-fill{height:100%;border-radius:4px;transition:width .7s cubic-bezier(.22,1,.36,1)}
.bar-val{font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--gold);width:90px;text-align:right}
.prop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.prop-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:22px;position:relative;overflow:hidden}
.prop-card::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:linear-gradient(90deg,var(--gold),transparent)}
.toast{position:fixed;bottom:24px;right:24px;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:13px 20px;font-size:13px;z-index:200;animation:slideUp .25s ease;display:flex;align-items:center;gap:8px;box-shadow:0 8px 32px #00000055}
@keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
.badge{background:#1e2235;border:1px solid var(--border);border-radius:12px;padding:3px 10px;font-size:11px;color:var(--muted);display:inline-flex;align-items:center;gap:4px;cursor:pointer;transition:all .15s;white-space:nowrap}
.badge:hover{border-color:var(--gold);color:var(--gold)}
.ai-row{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--gold);padding:8px 0}
@keyframes spin{to{transform:rotate(360deg)}}
.spinner{width:14px;height:14px;border:2px solid #c9a84c44;border-top-color:var(--gold);border-radius:50%;animation:spin .7s linear infinite;flex-shrink:0}
.empty{text-align:center;padding:60px 20px;color:var(--muted)}
.empty-icon{font-size:40px;margin-bottom:12px;opacity:.4}
.ai-banner{background:linear-gradient(90deg,#1c1a0e,#1a1e2e);border:1px solid #c9a84c33;border-radius:10px;padding:11px 16px;font-size:12px;color:var(--muted);margin-bottom:14px;display:flex;align-items:center;gap:8px}
.sync-dot{width:7px;height:7px;border-radius:50%;background:var(--green);display:inline-block;flex-shrink:0}
.sync-dot.pulsing{animation:pulse 1.2s ease infinite}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.7)}}
.shared-panel{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:28px;width:100%;max-width:700px;max-height:92vh;overflow-y:auto}
.invoice-row{display:flex;align-items:flex-start;gap:14px;padding:14px 0;border-bottom:1px solid var(--border)}
.invoice-row:last-child{border-bottom:none}
.invoice-thumb-grid{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
.invoice-thumb{width:60px;height:60px;border-radius:8px;object-fit:cover;border:1px solid var(--border);cursor:pointer;transition:all .15s}
.invoice-thumb:hover{transform:scale(1.07);border-color:var(--gold)}
.dl-btn{background:none;border:1px solid var(--border);color:var(--muted);border-radius:6px;padding:4px 10px;font-size:11px;font-family:'Outfit',sans-serif;cursor:pointer;transition:all .15s;display:inline-flex;align-items:center;gap:4px}
.dl-btn:hover{border-color:var(--gold);color:var(--gold)}
`;

/* ── App ── */
export default function App() {
  const [props, setProps]   = useState(SEED_PROPS);
  const [bills, setBills]   = useState(SEED_BILLS);
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [view, setView]     = useState("dashboard");
  const [taxYear, setTaxYear] = useState("2025–26");
  const [filterProp, setFilterProp] = useState("all");
  const [filterCat,  setFilterCat]  = useState("all");
  const [toast, setToast] = useState(null);

  // modals
  const [showBillModal,   setShowBillModal]   = useState(false);
  const [editId,          setEditId]          = useState(null);
  const [showPropModal,   setShowPropModal]   = useState(false);
  const [showCamera,      setShowCamera]      = useState(false);
  const [cameraTarget,    setCameraTarget]    = useState(null);
  const [viewerImg,       setViewerImg]       = useState(null);
  const [viewingBillId,   setViewingBillId]   = useState(null);
  const [aiParsing,       setAiParsing]       = useState(false);
  const [showSharedFile,  setShowSharedFile]  = useState(false);

  const blank = { propertyId: SEED_PROPS[0].id, category: CATEGORIES[0], description: "", amount: "", date: new Date().toISOString().slice(0,10), taxYear: "2025–26", deductible: true, receipts: [] };
  const [form,     setForm]     = useState(blank);
  const [propForm, setPropForm] = useState({ name:"", address:"" });

  /* ── Load shared store on mount ── */
  useEffect(()=>{
    loadStore().then(data=>{
      if(data?.bills) setBills(data.bills);
      if(data?.props) setProps(data.props);
      setLoaded(true);
    });
  },[]);

  /* ── Auto-save whenever bills/props change (after initial load) ── */
  const saveTimer = useRef(null);
  useEffect(()=>{
    if(!loaded) return;
    clearTimeout(saveTimer.current);
    setSyncing(true);
    saveTimer.current = setTimeout(async()=>{
      await saveStore({bills, props, savedAt: new Date().toISOString()});
      setSyncing(false);
    }, 800);
  },[bills, props, loaded]);

  const videoRef  = useRef(null);
  const streamRef = useRef(null);

  const showToast = (msg, type="ok") => { setToast({msg,type}); setTimeout(()=>setToast(null),2800); };
  const patchForm = patch => setForm(f=>({...f,...patch}));

  /* filtered */
  const filtered = useMemo(()=>bills.filter(b=>
    b.taxYear===taxYear &&
    (filterProp==="all"||b.propertyId===filterProp) &&
    (filterCat==="all"||b.category===filterCat)
  ),[bills,taxYear,filterProp,filterCat]);

  const totalDed = useMemo(()=>filtered.filter(b=>b.deductible).reduce((s,b)=>s+Number(b.amount),0),[filtered]);
  const totalNon = useMemo(()=>filtered.filter(b=>!b.deductible).reduce((s,b)=>s+Number(b.amount),0),[filtered]);
  const receiptCount = useMemo(()=>filtered.reduce((s,b)=>s+(b.receipts?.length||0),0),[filtered]);

  const byCategory = useMemo(()=>{
    const m={};
    filtered.filter(b=>b.deductible).forEach(b=>{m[b.category]=(m[b.category]||0)+Number(b.amount);});
    return Object.entries(m).sort((a,b)=>b[1]-a[1]);
  },[filtered]);

  /* bill crud */
  const openAdd  = () => { setForm({...blank,propertyId:props[0]?.id||""}); setEditId(null); setShowBillModal(true); };
  const openEdit = b  => { setForm({...b}); setEditId(b.id); setShowBillModal(true); };
  const saveBill = () => {
    if(!form.propertyId||!form.amount||!form.date||!form.description){ showToast("Fill all required fields","err"); return; }
    if(editId) setBills(bs=>bs.map(b=>b.id===editId?{...form,id:editId,amount:parseFloat(form.amount)}:b));
    else setBills(bs=>[...bs,{...form,id:uid(),amount:parseFloat(form.amount)}]);
    setShowBillModal(false); showToast(editId?"Bill updated ✓":"Bill added ✓");
  };
  const deleteBill = id => { setBills(bs=>bs.filter(b=>b.id!==id)); showToast("Bill deleted","err"); };

  /* receipts */
  const attachReceipts = (target, urls) => {
    if(target==="form") patchForm({receipts:[...(form.receipts||[]),...urls]});
    else setBills(bs=>bs.map(b=>b.id===target?{...b,receipts:[...(b.receipts||[]),...urls]}:b));
    showToast(`${urls.length} receipt(s) attached 📎`);
  };

  const readFiles = (files, target) => {
    const readers = files.map(f=>new Promise(res=>{ const r=new FileReader(); r.onload=e=>res(e.target.result); r.readAsDataURL(f); }));
    Promise.all(readers).then(urls=>{
      attachReceipts(target, urls);
      if(target==="form" && urls.length>0) parseWithAI(urls[0]);
    });
  };

  const handleFileChange = (e, target) => {
    const files = Array.from(e.target.files||[]);
    if(files.length) readFiles(files, target);
    e.target.value="";
  };

  /* AI parse */
  const parseWithAI = async dataUrl => {
    setAiParsing(true);
    try {
      const base64 = dataUrl.split(",")[1];
      const mediaType = dataUrl.split(";")[0].split(":")[1];
      const res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514",
          max_tokens:400,
          messages:[{role:"user",content:[
            {type:"image",source:{type:"base64",media_type:mediaType,data:base64}},
            {type:"text",text:`Analyse this receipt/bill image for an Australian investment property. Respond ONLY with a JSON object, no markdown, no explanation:
{"description":"short bill description","amount":number_or_null,"date":"YYYY-MM-DD_or_null","category":"one of: Council Rates|Water & Sewerage|Insurance|Property Management|Repairs & Maintenance|Strata/Body Corporate|Mortgage Interest|Accounting & Legal|Pest Control|Gardening/Cleaning|Advertising|Other"}`}
          ]}]
        })
      });
      const data = await res.json();
      const text = data.content?.map(c=>c.text||"").join("").trim();
      const p = JSON.parse(text.replace(/```json|```/g,"").trim());
      setForm(f=>({
        ...f,
        description: p.description||f.description,
        amount: p.amount!=null ? String(p.amount) : f.amount,
        date:   p.date||f.date,
        category: CATEGORIES.includes(p.category) ? p.category : f.category,
      }));
      showToast("AI filled details from receipt ✨");
    } catch { showToast("Couldn't auto-read receipt","err"); }
    setAiParsing(false);
  };

  /* camera */
  const startCamera = useCallback(async ()=>{
    try {
      const stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"},audio:false});
      streamRef.current=stream;
      if(videoRef.current) videoRef.current.srcObject=stream;
    } catch { showToast("Camera not available","err"); setShowCamera(false); }
  },[]);

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach(t=>t.stop());
    streamRef.current=null;
    setShowCamera(false);
  };

  const capturePhoto = () => {
    const v=videoRef.current; if(!v) return;
    const c=document.createElement("canvas");
    c.width=v.videoWidth; c.height=v.videoHeight;
    c.getContext("2d").drawImage(v,0,0);
    const url=c.toDataURL("image/jpeg",0.88);
    attachReceipts(cameraTarget,[url]);
    if(cameraTarget==="form") parseWithAI(url);
    closeCamera();
  };

  const openCamera = target => { setCameraTarget(target); setShowCamera(true); };

  /* property crud */
  const saveProp = () => {
    if(!propForm.name){ showToast("Enter a name","err"); return; }
    setProps(ps=>[...ps,{id:uid(),...propForm}]);
    setPropForm({name:"",address:""}); setShowPropModal(false); showToast("Property added ✓");
  };

  const viewingBill = bills.find(b=>b.id===viewingBillId);

  /* ── Render ── */
  return (
    <div className="app">
      <style>{CSS}</style>

      {/* NAV */}
      <nav className="nav">
        <div className="logo-block">
          <img src="data:image/png;base64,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" alt="App icon" style={{width:36,height:36,borderRadius:9,flexShrink:0,marginRight:14}}/>
        </div>
        {[["dashboard","Dashboard"],["bills","Bills"],["properties","Properties"]].map(([v,l])=>(
          <button key={v} className={`navbtn${view===v?" on":""}`} onClick={()=>setView(v)}>{l}</button>
        ))}
        <div className="spacer"/>
        <div style={{display:"flex",alignItems:"center",gap:6}}>
          <span className={`sync-dot${syncing?" pulsing":""}`} title={syncing?"Saving…":"Saved"}/>
          <span style={{fontSize:11,color:"var(--muted)"}}>{syncing?"Saving…":"Saved"}</span>
        </div>
      </nav>

      <div className="main">
        {/* FILTERS */}
        <div className="filters">
          <select className="sel" value={taxYear} onChange={e=>setTaxYear(e.target.value)}>
            {TAX_YEARS.map(y=><option key={y}>{y}</option>)}
          </select>
          <select className="sel" value={filterProp} onChange={e=>setFilterProp(e.target.value)}>
            <option value="all">All Properties</option>
            {props.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {view==="bills" && (
            <select className="sel" value={filterCat} onChange={e=>setFilterCat(e.target.value)}>
              <option value="all">All Categories</option>
              {CATEGORIES.map(c=><option key={c}>{c}</option>)}
            </select>
          )}
          <div className="spacer"/>
          <button className="btn btn-ghost" onClick={()=>openCamera("form")}>📷 Capture Receipt</button>
          <button className="btn btn-ghost" onClick={()=>setShowSharedFile(true)} title="Shared Invoice File" style={{padding:"9px 13px",fontSize:16}}>🗂</button>
          <button className="btn btn-gold" onClick={openAdd}>+ Add Bill</button>
        </div>

        {/* ══ DASHBOARD ══ */}
        {view==="dashboard" && (<>
          <div className="stat-grid">
            <div className="stat">
              <div className="stat-label">Total Deductible</div>
              <div className="stat-val" style={{color:"var(--gold)"}}>{fmt(totalDed)}</div>
              <div className="stat-sub">{filtered.filter(b=>b.deductible).length} bills · {taxYear}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Non-Deductible</div>
              <div className="stat-val" style={{color:"var(--muted)"}}>{fmt(totalNon)}</div>
              <div className="stat-sub">{filtered.filter(b=>!b.deductible).length} bills</div>
            </div>
            <div className="stat">
              <div className="stat-label">Total Bills</div>
              <div className="stat-val">{filtered.length}</div>
              <div className="stat-sub">across {new Set(filtered.map(b=>b.propertyId)).size} propert{new Set(filtered.map(b=>b.propertyId)).size===1?"y":"ies"}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Receipts Stored</div>
              <div className="stat-val" style={{color:"var(--green)"}}>{receiptCount}</div>
              <div className="stat-sub">photos & screenshots</div>
            </div>
          </div>

          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:18,marginBottom:18}}>
            <div className="card" style={{padding:24}}>
              <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:17,fontWeight:700,marginBottom:18}}>Deductibles by Category</div>
              {byCategory.length===0 && <div style={{color:"var(--muted)",fontSize:13}}>No data yet.</div>}
              {byCategory.map(([cat,amt])=>(
                <div className="bar-row" key={cat}>
                  <div className="bar-label" title={cat}>
                    <span style={{display:"inline-block",width:7,height:7,borderRadius:"50%",background:CAT_COLORS[cat]||"#888",marginRight:6}}/>
                    {cat}
                  </div>
                  <div className="bar-track"><div className="bar-fill" style={{width:`${Math.round(amt/totalDed*100)||0}%`,background:CAT_COLORS[cat]||"#888"}}/></div>
                  <div className="bar-val">{fmt(amt)}</div>
                </div>
              ))}
            </div>
            <div className="card" style={{padding:24}}>
              <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:17,fontWeight:700,marginBottom:18}}>Deductibles by Property</div>
              {Object.entries(
                filtered.filter(b=>b.deductible).reduce((m,b)=>{
                  const p=props.find(x=>x.id===b.propertyId);
                  const n=p?p.name:"Unknown";
                  m[n]=(m[n]||0)+Number(b.amount); return m;
                },{})
              ).sort((a,b)=>b[1]-a[1]).map(([name,amt],i)=>(
                <div className="bar-row" key={name}>
                  <div className="bar-label" title={name}>{name}</div>
                  <div className="bar-track"><div className="bar-fill" style={{width:`${Math.round(amt/totalDed*100)||0}%`,background:["#c9a84c","#4db89a","#4fa3c7","#9b6fcf"][i%4]}}/></div>
                  <div className="bar-val">{fmt(amt)}</div>
                </div>
              ))}
              {totalDed===0 && <div style={{color:"var(--muted)",fontSize:13}}>No data yet.</div>}
            </div>
          </div>

          {/* Recent receipts */}
          <div className="card" style={{padding:24}}>
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:17,fontWeight:700,marginBottom:16}}>Bills with Receipts</div>
            {filtered.filter(b=>b.receipts?.length>0).length===0 && (
              <div style={{color:"var(--muted)",fontSize:13}}>No receipts yet. Use 📷 Capture Receipt or attach files when adding a bill.</div>
            )}
            {filtered.filter(b=>b.receipts?.length>0).slice(0,5).map(b=>{
              const p=props.find(x=>x.id===b.propertyId);
              return (
                <div key={b.id} style={{display:"flex",alignItems:"flex-start",gap:14,padding:"12px 0",borderBottom:"1px solid var(--border)"}}>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:500}}>{b.description}</div>
                    <div style={{fontSize:12,color:"var(--muted)",marginTop:2}}>{p?.name} · {b.category} · {b.date}</div>
                    <div className="receipt-strip" style={{marginTop:8}}>
                      {b.receipts.map((r,i)=>(
                        <img key={i} src={r} className="receipt-thumb" alt="receipt" onClick={()=>setViewerImg(r)}/>
                      ))}
                    </div>
                  </div>
                  <div style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--gold)",fontSize:15,flexShrink:0}}>{fmt(b.amount)}</div>
                </div>
              );
            })}
          </div>
        </>)}

        {/* ══ BILLS ══ */}
        {view==="bills" && (
          <div className="bills-wrap">
            <div className="bill-head">
              {["Description","Property","Category","Amount","Receipts","Actions"].map(h=>(
                <span key={h} className="col-h">{h}</span>
              ))}
            </div>
            {filtered.length===0 && (
              <div className="empty">
                <div className="empty-icon">🧾</div>
                <div>No bills found.</div>
                <button className="btn btn-gold" style={{marginTop:14}} onClick={openAdd}>+ Add First Bill</button>
              </div>
            )}
            {filtered.map(b=>{
              const p=props.find(x=>x.id===b.propertyId);
              return (
                <div key={b.id} className="bill-row">
                  <div>
                    <div style={{fontSize:14,fontWeight:500}}>{b.description}</div>
                    <div style={{fontSize:11,color:"var(--muted)",marginTop:2}}>{b.date}</div>
                  </div>
                  <div style={{fontSize:13,color:"var(--muted)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p?.name||"—"}</div>
                  <div>
                    <span className="tag" style={{background:CAT_COLORS[b.category]+"22",color:CAT_COLORS[b.category]}}>
                      <span style={{width:6,height:6,borderRadius:"50%",background:CAT_COLORS[b.category],display:"inline-block"}}/>
                      {b.category}
                    </span>
                  </div>
                  <div>
                    <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:14,color:b.deductible?"var(--gold)":"var(--muted)"}}>{fmt(b.amount)}</div>
                    {!b.deductible&&<div style={{fontSize:10,color:"var(--muted)"}}>non-ded.</div>}
                  </div>
                  <div>
                    {b.receipts?.length>0
                      ? <span className="badge" onClick={()=>setViewingBillId(b.id)}>📎 {b.receipts.length}</span>
                      : <label style={{cursor:"pointer"}}>
                          <span className="badge">+ add</span>
                          <input type="file" accept="image/*" multiple style={{display:"none"}} onChange={e=>handleFileChange(e,b.id)}/>
                        </label>
                    }
                  </div>
                  <div style={{display:"flex",gap:4,alignItems:"center"}}>
                    <button className="btn-icon" title="Camera" onClick={()=>openCamera(b.id)}>📷</button>
                    <label style={{cursor:"pointer"}} title="Upload">
                      <span className="btn-icon">🖼</span>
                      <input type="file" accept="image/*" multiple style={{display:"none"}} onChange={e=>handleFileChange(e,b.id)}/>
                    </label>
                    <button className="btn-icon" title="Edit" onClick={()=>openEdit(b)}>✏️</button>
                    <button className="btn-danger" onClick={()=>deleteBill(b.id)}>Del</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ══ PROPERTIES ══ */}
        {view==="properties" && (<>
          <div style={{display:"flex",justifyContent:"flex-end",marginBottom:18}}>
            <button className="btn btn-gold" onClick={()=>setShowPropModal(true)}>+ Add Property</button>
          </div>
          <div className="prop-grid">
            {props.map(p=>{
              const pb=bills.filter(b=>b.propertyId===p.id&&b.taxYear===taxYear&&b.deductible);
              const total=pb.reduce((s,b)=>s+Number(b.amount),0);
              const recs=pb.reduce((s,b)=>s+(b.receipts?.length||0),0);
              return (
                <div className="prop-card" key={p.id}>
                  <div style={{fontSize:16,fontWeight:600,marginBottom:4}}>{p.name}</div>
                  <div style={{fontSize:12,color:"var(--muted)",marginBottom:18}}>{p.address}</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                    <div>
                      <div className="stat-label">Deductibles {taxYear}</div>
                      <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22,color:"var(--gold)"}}>{fmt(total)}</div>
                    </div>
                    <div>
                      <div className="stat-label">Bills / Receipts</div>
                      <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22}}>{pb.length} / {recs}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>)}
      </div>

      {/* ══ BILL MODAL ══ */}
      {showBillModal && (
        <div className="overlay" onClick={e=>{if(e.target===e.currentTarget)setShowBillModal(false)}}>
          <div className="modal">
            <div className="modal-title">{editId?"Edit Bill":"Add Bill"}</div>
            <div className="form-grid">
              <div className="form-full">
                <label className="label">Property *</label>
                <select className="inp" value={form.propertyId} onChange={e=>patchForm({propertyId:e.target.value})}>
                  {props.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="form-full">
                <label className="label">Description *</label>
                <input className="inp" placeholder="e.g. Q2 council rates" value={form.description} onChange={e=>patchForm({description:e.target.value})}/>
              </div>
              <div>
                <label className="label">Amount (AUD) *</label>
                <input className="inp" type="number" placeholder="0.00" value={form.amount} onChange={e=>patchForm({amount:e.target.value})}/>
              </div>
              <div>
                <label className="label">Date *</label>
                <input className="inp" type="date" value={form.date} onChange={e=>patchForm({date:e.target.value})}/>
              </div>
              <div>
                <label className="label">Category</label>
                <select className="inp" value={form.category} onChange={e=>patchForm({category:e.target.value})}>
                  {CATEGORIES.map(c=><option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Tax Year</label>
                <select className="inp" value={form.taxYear} onChange={e=>patchForm({taxYear:e.target.value})}>
                  {TAX_YEARS.map(y=><option key={y}>{y}</option>)}
                </select>
              </div>
              <div className="form-full">
                <div className="toggle-row">
                  <button className={`toggle ${form.deductible?"on":"off"}`} onClick={()=>patchForm({deductible:!form.deductible})}/>
                  <span style={{fontSize:14}}>Tax Deductible</span>
                  {form.deductible&&<span style={{fontSize:11,color:"var(--green)",marginLeft:4}}>✓ counts toward deductibles</span>}
                </div>
              </div>

              {/* RECEIPTS */}
              <div className="form-full">
                <label className="label">Receipts & Photos</label>
                <div className="ai-banner">
                  ✨ <span>Attach a receipt photo and AI will automatically fill in the amount, date and category.</span>
                </div>
                {aiParsing && <div className="ai-row"><div className="spinner"/><span>Reading receipt with AI…</span></div>}
                <div style={{display:"flex",gap:8,marginBottom:10}}>
                  <button className="btn btn-ghost" style={{flex:1,justifyContent:"center"}} onClick={()=>openCamera("form")}>
                    📷 Camera
                  </button>
                  <label style={{flex:1}}>
                    <div className="btn btn-ghost" style={{width:"100%",justifyContent:"center",cursor:"pointer"}}>🖼 Upload</div>
                    <input type="file" accept="image/*" multiple style={{display:"none"}} onChange={e=>handleFileChange(e,"form")}/>
                  </label>
                </div>
                {form.receipts?.length>0 ? (
                  <div className="receipt-strip">
                    {form.receipts.map((r,i)=>(
                      <div key={i} style={{position:"relative"}}>
                        <img src={r} className="receipt-thumb" style={{width:56,height:56}} alt="receipt" onClick={()=>setViewerImg(r)}/>
                        <button onClick={()=>patchForm({receipts:form.receipts.filter((_,j)=>j!==i)})} style={{position:"absolute",top:-5,right:-5,width:16,height:16,borderRadius:"50%",background:"var(--red)",border:"none",color:"#fff",fontSize:9,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{fontSize:12,color:"var(--muted)"}}>No receipts attached yet.</div>
                )}
              </div>
            </div>
            <div style={{display:"flex",gap:10,marginTop:22,justifyContent:"flex-end"}}>
              <button className="btn btn-ghost" onClick={()=>setShowBillModal(false)}>Cancel</button>
              <button className="btn btn-gold" onClick={saveBill}>{editId?"Save Changes":"Add Bill"}</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ PROPERTY MODAL ══ */}
      {showPropModal && (
        <div className="overlay" onClick={e=>{if(e.target===e.currentTarget)setShowPropModal(false)}}>
          <div className="modal" style={{maxWidth:420}}>
            <div className="modal-title">Add Property</div>
            <div style={{display:"flex",flexDirection:"column",gap:14}}>
              <div>
                <label className="label">Property Name *</label>
                <input className="inp" placeholder="e.g. 12 Maple St, Brunswick" value={propForm.name} onChange={e=>setPropForm(f=>({...f,name:e.target.value}))}/>
              </div>
              <div>
                <label className="label">Address</label>
                <input className="inp" placeholder="Suburb, State, Postcode" value={propForm.address} onChange={e=>setPropForm(f=>({...f,address:e.target.value}))}/>
              </div>
            </div>
            <div style={{display:"flex",gap:10,marginTop:22,justifyContent:"flex-end"}}>
              <button className="btn btn-ghost" onClick={()=>setShowPropModal(false)}>Cancel</button>
              <button className="btn btn-gold" onClick={saveProp}>Add Property</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ CAMERA MODAL ══ */}
      {showCamera && (
        <div className="overlay">
          <div className="cam-modal">
            <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:19,fontWeight:700,marginBottom:14}}>📷 Capture Receipt</div>
            <video
              ref={el=>{ videoRef.current=el; if(el) startCamera(); }}
              className="cam-video"
              autoPlay playsInline muted
            />
            <div style={{fontSize:11,color:"var(--muted)",margin:"10px 0 14px"}}>
              Point at your receipt or bill — AI will read it and fill in the details automatically.
            </div>
            <div style={{display:"flex",gap:10,justifyContent:"flex-end"}}>
              <button className="btn btn-ghost" onClick={closeCamera}>Cancel</button>
              <button className="btn btn-gold" onClick={capturePhoto}>📸 Capture</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ SINGLE IMAGE VIEWER ══ */}
      {viewerImg && (
        <div className="overlay" onClick={()=>setViewerImg(null)}>
          <div className="receipt-viewer-img">
            <img src={viewerImg} alt="Receipt"/>
            <button onClick={()=>setViewerImg(null)} style={{position:"absolute",top:12,right:12,background:"#000000bb",border:"none",color:"#fff",borderRadius:"50%",width:32,height:32,cursor:"pointer",fontSize:16,display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
          </div>
        </div>
      )}

      {/* ══ BILL RECEIPTS GALLERY ══ */}
      {viewingBill && (
        <div className="overlay" onClick={e=>{if(e.target===e.currentTarget)setViewingBillId(null)}}>
          <div className="modal" style={{maxWidth:580}}>
            <div className="modal-title">Receipts — {viewingBill.description}</div>
            <div style={{display:"flex",gap:12,flexWrap:"wrap",marginBottom:18}}>
              {viewingBill.receipts.map((r,i)=>(
                <div key={i} style={{position:"relative"}}>
                  <img src={r} alt="receipt" style={{width:130,height:130,objectFit:"cover",borderRadius:10,border:"1px solid var(--border)",cursor:"pointer",display:"block"}} onClick={()=>setViewerImg(r)}/>
                  <button onClick={()=>setBills(bs=>bs.map(b=>b.id===viewingBill.id?{...b,receipts:b.receipts.filter((_,j)=>j!==i)}:b))} style={{position:"absolute",top:-6,right:-6,width:20,height:20,borderRadius:"50%",background:"var(--red)",border:"2px solid var(--card)",color:"#fff",fontSize:10,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
                </div>
              ))}
            </div>
            <div style={{display:"flex",gap:8}}>
              <button className="btn btn-ghost" style={{flex:1,justifyContent:"center"}} onClick={()=>{setViewingBillId(null);openCamera(viewingBill.id);}}>📷 Camera</button>
              <label style={{flex:1}}>
                <div className="btn btn-ghost" style={{width:"100%",justifyContent:"center",cursor:"pointer"}}>🖼 Upload</div>
                <input type="file" accept="image/*" multiple style={{display:"none"}} onChange={e=>handleFileChange(e,viewingBill.id)}/>
              </label>
              <button className="btn btn-ghost" style={{flex:1,justifyContent:"center"}} onClick={()=>setViewingBillId(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ SHARED FILE MODAL ══ */}
      {showSharedFile && (()=>{
        const allWithReceipts = bills.filter(b=>b.receipts?.length>0);
        const byProp = props.map(p=>({
          prop: p,
          bills: bills.filter(b=>b.propertyId===p.id && b.receipts?.length>0)
        })).filter(g=>g.bills.length>0);

        const downloadReceipt = (dataUrl, billDesc, idx) => {
          const a = document.createElement("a");
          a.href = dataUrl;
          const ext = dataUrl.startsWith("data:image/png") ? "png" : "jpg";
          a.download = `${billDesc.replace(/[^a-z0-9]/gi,"_")}_receipt_${idx+1}.${ext}`;
          a.click();
        };

        const exportCSV = () => {
          const rows = [["Property","Category","Description","Amount","Date","Tax Year","Deductible","Receipts"]];
          bills.forEach(b=>{
            const p = props.find(x=>x.id===b.propertyId);
            rows.push([p?.name||"",b.category,b.description,b.amount,b.date,b.taxYear,b.deductible?"Yes":"No",b.receipts?.length||0]);
          });
          const csv = rows.map(r=>r.map(v=>`"${v}"`).join(",")).join("\n");
          const blob = new Blob([csv],{type:"text/csv"});
          const a = document.createElement("a");
          a.href=URL.createObjectURL(blob); a.download="PropertyLedger_bills.csv"; a.click();
        };

        const totalReceipts = bills.reduce((s,b)=>s+(b.receipts?.length||0),0);
        const totalDedAll = bills.filter(b=>b.deductible).reduce((s,b)=>s+Number(b.amount),0);

        return (
          <div className="overlay" onClick={e=>{if(e.target===e.currentTarget)setShowSharedFile(false)}}>
            <div className="shared-panel">
              <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:6}}>
                <div>
                  <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:22,fontWeight:700}}>🗂 Shared Invoice File</div>
                  <div style={{fontSize:12,color:"var(--muted)",marginTop:4}}>Persisted across sessions · visible to all users of this app</div>
                </div>
                <button className="btn-icon" onClick={()=>setShowSharedFile(false)} style={{fontSize:18}}>✕</button>
              </div>

              {/* summary strip */}
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,margin:"18px 0"}}>
                {[
                  ["Total Bills", bills.length, ""],
                  ["Receipts Stored", totalReceipts, "📎"],
                  ["All-Time Deductibles", fmt(totalDedAll), ""],
                ].map(([label,val,icon])=>(
                  <div key={label} style={{background:"#13151f",border:"1px solid var(--border)",borderRadius:10,padding:"12px 16px"}}>
                    <div style={{fontSize:10,letterSpacing:".07em",textTransform:"uppercase",color:"var(--muted)",marginBottom:5}}>{label}</div>
                    <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:20,fontWeight:700,color:"var(--gold)"}}>{icon} {val}</div>
                  </div>
                ))}
              </div>

              {/* export bar */}
              <div style={{display:"flex",gap:8,marginBottom:20}}>
                <button className="btn btn-ghost" style={{fontSize:12}} onClick={exportCSV}>⬇ Export CSV</button>
                <div style={{flex:1}}/>
                <div style={{fontSize:11,color:"var(--muted)",alignSelf:"center"}}>
                  <span className="sync-dot" style={{marginRight:5}}/>
                  Auto-saved · shared storage
                </div>
              </div>

              {/* invoices by property */}
              <div style={{fontFamily:"'Cormorant Garamond',serif",fontSize:16,fontWeight:700,marginBottom:14,color:"var(--gold)"}}>
                Receipts & Invoices
              </div>

              {byProp.length===0 && (
                <div style={{textAlign:"center",padding:"40px 0",color:"var(--muted)"}}>
                  <div style={{fontSize:36,marginBottom:10,opacity:.4}}>📭</div>
                  <div>No receipts stored yet.</div>
                  <div style={{fontSize:12,marginTop:4}}>Attach photos or screenshots to bills to see them here.</div>
                </div>
              )}

              {byProp.map(({prop,bills:pbills})=>(
                <div key={prop.id} style={{marginBottom:24}}>
                  <div style={{fontSize:13,fontWeight:600,color:"var(--text)",marginBottom:10,display:"flex",alignItems:"center",gap:8}}>
                    <span style={{width:8,height:8,borderRadius:"50%",background:"var(--gold)",display:"inline-block"}}/>
                    {prop.name}
                    <span style={{fontSize:11,color:"var(--muted)",fontWeight:400}}>{prop.address}</span>
                  </div>
                  {pbills.map(b=>(
                    <div className="invoice-row" key={b.id}>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                          <span style={{fontSize:13,fontWeight:500}}>{b.description}</span>
                          <span className="tag" style={{background:CAT_COLORS[b.category]+"22",color:CAT_COLORS[b.category],fontSize:10}}>
                            {b.category}
                          </span>
                          {b.deductible && <span style={{fontSize:10,color:"var(--green)"}}>✓ deductible</span>}
                        </div>
                        <div style={{fontSize:11,color:"var(--muted)",marginTop:3}}>
                          {b.date} · {b.taxYear}
                        </div>
                        <div className="invoice-thumb-grid">
                          {b.receipts.map((r,i)=>(
                            <div key={i} style={{position:"relative"}}>
                              <img src={r} className="invoice-thumb" alt={`Receipt ${i+1}`} onClick={()=>setViewerImg(r)}/>
                              <button className="dl-btn" style={{position:"absolute",bottom:-1,right:-1,padding:"2px 5px",fontSize:9,borderRadius:"0 0 7px 0",background:"var(--card)"}} onClick={()=>downloadReceipt(r,b.description,i)} title="Download">⬇</button>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div style={{textAlign:"right",flexShrink:0}}>
                        <div style={{fontFamily:"'JetBrains Mono',monospace",color:"var(--gold)",fontSize:15}}>{fmt(b.amount)}</div>
                        <div style={{fontSize:11,color:"var(--muted)",marginTop:4}}>{b.receipts.length} receipt{b.receipts.length!==1?"s":""}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ))}

              {/* bills without receipts */}
              {(()=>{
                const missing = bills.filter(b=>!b.receipts?.length);
                if(!missing.length) return null;
                return (
                  <div style={{marginTop:4}}>
                    <div style={{fontSize:12,color:"var(--muted)",marginBottom:10,display:"flex",alignItems:"center",gap:6}}>
                      <span style={{width:7,height:7,borderRadius:"50%",background:"var(--red)",display:"inline-block"}}/>
                      {missing.length} bill{missing.length!==1?"s":""} without receipts
                    </div>
                    {missing.map(b=>{
                      const p=props.find(x=>x.id===b.propertyId);
                      return (
                        <div key={b.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:"1px solid var(--border)",opacity:.7}}>
                          <span style={{flex:1,fontSize:13}}>{b.description}</span>
                          <span style={{fontSize:11,color:"var(--muted)"}}>{p?.name}</span>
                          <span style={{fontFamily:"'JetBrains Mono',monospace",fontSize:13,color:"var(--muted)"}}>{fmt(b.amount)}</span>
                          <label style={{cursor:"pointer"}}>
                            <span className="dl-btn">+ Receipt</span>
                            <input type="file" accept="image/*" multiple style={{display:"none"}} onChange={e=>{ handleFileChange(e,b.id); }}/>
                          </label>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })()}

      {/* ══ TOAST ══ */}
      {toast && (
        <div className="toast" style={{borderColor:toast.type==="err"?"#3a1818":undefined}}>
          <span style={{color:toast.type==="err"?"var(--red)":"var(--green)"}}>{toast.type==="err"?"✕":"✓"}</span>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
