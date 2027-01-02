"""Pure thermal model; geometry and equations parallel the editor's Core.calc."""
import math
import base64
import binascii
import json
import re
from pathlib import Path

# Generated from the canonical Core catalog by build.mjs; immutable release data.
HEIZKOERPER_KATALOG = json.loads(Path(__file__).with_name("heizkoerper-katalog.json").read_text(encoding="utf-8"))

KINDS={"window","balcony","door","shutter","radiator","ventilation"}
ID=re.compile(r"^[A-Za-z0-9_-]{1,80}$")
ENTITY=re.compile(r"^(sensor|climate)\.[a-z0-9_]+$")
OUTSIDE_ENTITY=re.compile(r"^(sensor|climate|weather)\.[a-z0-9_]+$")

def finite(*values):
    return all(isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v) for v in values)

def cross(a,b,c):
    return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])


def dot(a,b):
    return a[0]*b[0]+a[1]*b[1]


def on_segment(a,b,c):
    return abs(cross(a,b,c))<1e-8 and min(a[0],b[0])-1e-8<=c[0]<=max(a[0],b[0])+1e-8 and min(a[1],b[1])-1e-8<=c[1]<=max(a[1],b[1])+1e-8


def segments_intersect(a,b,c,d):
    x,y,z,t=cross(a,b,c),cross(a,b,d),cross(c,d,a),cross(c,d,b)
    return (x*y<0 and z*t<0) or on_segment(a,b,c) or on_segment(a,b,d) or on_segment(c,d,a) or on_segment(c,d,b)


def edges(points):
    return list(zip(points,points[1:]+points[:1]))


def signed_area(points):
    return sum(a[0]*b[1]-b[0]*a[1] for a,b in edges(points))/2


def valid_polygon(points):
    if not isinstance(points,list) or not 3<=len(points)<=60:
        return False
    if any(not isinstance(p,list) or len(p)!=2 or not finite(*p) or any(abs(v)>1000 for v in p) for p in points):
        return False
    es=edges(points)
    if abs(signed_area(points))<.0001 or any(math.dist(a,b)<.0099 for a,b in es):
        return False
    for i,(a,b) in enumerate(es):
        for j,(c,d) in enumerate(es[i+1:],i+1):
            if j==i+1 or (i==0 and j==len(es)-1):
                continue
            if segments_intersect(a,b,c,d):
                return False
    return True


def polygons(r):
    if "points" in r:
        return [r["points"]]
    return [[[x,y],[x+w,y],[x+w,y+h],[x,y+h]] for x,y,w,h in r["rects"]]


def scan_intervals(points,y):
    xs=sorted(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a,b in edges(points) if min(a[1],b[1])<y<max(a[1],b[1]))
    return list(zip(xs[::2],xs[1::2]))


def polygon_overlap(p,q):
    # Between vertices and proper edge crossings, horizontal edge order cannot change.
    ys={a[1] for a in p+q}
    for a,b in edges(p):
        for c,d in edges(q):
            x,y=b[0]-a[0],b[1]-a[1];u,v=d[0]-c[0],d[1]-c[1]
            den=x*v-y*u
            if abs(den)<1e-10:continue
            t=((c[0]-a[0])*v-(c[1]-a[1])*u)/den
            z=((c[0]-a[0])*y-(c[1]-a[1])*x)/den
            if 0<t<1 and 0<z<1:ys.add(a[1]+t*y)
    ys=sorted(ys)
    for lo,hi in zip(ys,ys[1:]):
        if hi-lo<=.002:continue
        y=(lo+hi)/2
        if any(min(b,d)-max(a,c)>.002 for a,b in scan_intervals(p,y) for c,d in scan_intervals(q,y)):
            return True
    return False


# B16: three independent outdoor-air paths; absent settings keep the legacy formula.
def validate_ventilation(r):
    if "ventilation" not in r:
        return
    cfg=r["ventilation"]
    def valid(p):
        return isinstance(p,dict) and all(finite(p.get(k)) and lo<=p[k]<=hi for k,lo,hi in (
            ("infiltration",0,50),("window",0,50),("mechanicalFlow",0,50000),("recovery",0,100)))
    if not isinstance(cfg,dict) or not valid(cfg.get("design")) or ("actual" in cfg and not valid(cfg["actual"])):
        raise ValueError("Invalid detailed ventilation")

def ventilation_details(r,volume,T,ext,design):
    def loss(flow,eta=0):
        effektiv=flow*(1-eta/100)
        if not finite(effektiv):return None
        if effektiv==0:return 0
        return .34*flow*(1-eta/100)*(T-ext) if finite(T,ext) else None
    if "ventilation" not in r:
        return {"air":loss(volume*r["air"]) if finite(volume,r.get("air")) else None}
    try:
        validate_ventilation(r)
    except ValueError:
        return {"air":None}
    cfg=r["ventilation"];p=cfg["design"] if design else cfg.get("actual",cfg["design"])
    return {"air_infiltration":loss(volume*p["infiltration"]),
            "air_window":loss(volume*p["window"]),
            "air_mechanical":loss(p["mechanicalFlow"],p["recovery"])}

def validate_component_live(c):
    contact=c["type"] in ("window","balcony","door")
    vent=c["type"]=="ventilation"
    for key,domains in (("contactSensor",("binary_sensor",)),("ventStatus",("fan","switch","binary_sensor")),("ventDirectionSensor",("sensor",)),("ventTempSensor",("sensor",))):
        if key not in c:continue
        value=c[key]
        if not (contact if key=="contactSensor" else vent) or not isinstance(value,str) or len(value)>255 or (value and (not any(re.fullmatch(re.escape(d)+r"\.[a-z0-9_]+",value) for d in domains) or value.startswith("sensor.thermobuilder_"))):
            raise ValueError("Invalid live component entity: "+key)
    for key,choices in (("hinge",("left","right")),("openDirection",("inward","outward")),("ventDirection",("supply","exhaust","unknown"))):
        if key in c and (not (vent if key=="ventDirection" else contact) or c[key] not in choices):
            raise ValueError("Invalid component direction: "+key)
    if "doorMount" in c and (c["type"]!="door" or c["doorMount"] not in ("room","center","opposite")):
        raise ValueError("Invalid door mounting plane")


def jpeg_dimensions(value):
    if not isinstance(value,str) or len(value)>250000 or not re.fullmatch(r"data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}",value):return None
    try:data=base64.b64decode(value[23:],validate=True)
    except (ValueError,binascii.Error):return None
    if len(data)<8 or not data.startswith(b"\xff\xd8") or not data.endswith(b"\xff\xd9"):return None
    i=2
    while i<len(data)-4:
        if data[i]!=255:return None
        i+=1
        while i<len(data) and data[i]==255:i+=1
        if i>=len(data):return None
        marker=data[i];i+=1
        if marker in (217,218):return None
        if marker==1 or 208<=marker<=215:continue
        size=int.from_bytes(data[i:i+2],"big")
        if size<2 or i+size>len(data):return None
        if marker in (192,193,194,195,197,198,199,201,202,203,205,206,207):
            if size<8:return None
            return int.from_bytes(data[i+5:i+7],"big"),int.from_bytes(data[i+3:i+5],"big")
        i+=size
    return None

def validate_underlay(u):
    if not isinstance(u,dict):raise ValueError("Invalid underlay")
    def n(key,lo,hi):return finite(u.get(key)) and lo<=u[key]<=hi
    dim=jpeg_dimensions(u.get("data"))
    if not dim or any(isinstance(u.get(k),bool) or not isinstance(u.get(k),int) for k in ("pixelWidth","pixelHeight")) or dim!=(u.get("pixelWidth"),u.get("pixelHeight")) or not n("pixelWidth",1,2200) or not n("pixelHeight",1,2200) or dim[0]*dim[1]>4000000 or not n("x",-1000,1000) or not n("y",-1000,1000) or not n("metersPerPixel",.00001,1) or max(dim)*u["metersPerPixel"]>300 or not n("rotation",-180,180) or not n("opacity",.05,1) or not isinstance(u.get("visible"),bool) or not isinstance(u.get("calibrated"),bool):
        raise ValueError("Invalid or oversized underlay")
    if "calibration" in u:
        c=u["calibration"]
        def point(p):return isinstance(p,list) and len(p)==2 and finite(*p) and 0<=p[0]<=dim[0] and 0<=p[1]<=dim[1]
        if not u["calibrated"] or not isinstance(c,dict) or not point(c.get("p1")) or not point(c.get("p2")) or not finite(c.get("distance")) or not .01<=c["distance"]<=200 or abs(math.hypot(c["p2"][0]-c["p1"][0],c["p2"][1]-c["p1"][1])*u["metersPerPixel"]-c["distance"])>.00001:
            raise ValueError("Invalid underlay calibration")

def validate(m):
    if not isinstance(m,dict) or m.get("version") not in (1,2,3,4,5,6,7,8,9,10,11,12,13) or (len(json.dumps(m,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode("utf-8")) if "underlay" in m else len(json.dumps(m,allow_nan=False)))>800000:
        raise ValueError("Invalid or oversized ThermoBuilder model")
    fenstermodus=fenster_wert_methode(m)
    if m["version"]<13 and fenstermodus!="legacy":
        raise ValueError("Explicit window calculation method requires project format 13")
    if "northAzimuthDegrees" in m and (type(m["northAzimuthDegrees"]) not in (int,float) or not math.isfinite(m["northAzimuthDegrees"]) or not 0 <= m["northAzimuthDegrees"] < 360):
        raise ValueError("Invalid north orientation")
    if "underlay" in m:validate_underlay(m["underlay"])
    if "geometryOnly" in m and not isinstance(m["geometryOnly"],bool):
        raise ValueError("Invalid geometry-only mode")
    if "geometryLocked" in m and not isinstance(m["geometryLocked"],bool):
        raise ValueError("Invalid geometry lock")
    rooms,components=m.get("rooms"),m.get("components")
    if not isinstance(rooms,list) or not isinstance(components,list) or len(rooms)>50 or len(components)>500:
        raise ValueError("Maximum 50 rooms and 500 components")
    def num(obj,key,lo,hi,default=None):
        value=obj.get(key,default)
        if not finite(value) or not lo<=value<=hi:raise ValueError("Invalid "+key)
    def ident(value):
        if not isinstance(value,str) or not ID.fullmatch(value):raise ValueError("Invalid identifier")
    def entity(value,kind="temperature"):
        if value == "":
            return
        if not isinstance(value,str) or len(value)>255 or not (OUTSIDE_ENTITY if kind=="outsideTemperature" else ENTITY).fullmatch(value) or value.startswith("sensor.thermobuilder_") or (kind=="humidity" and not value.startswith("sensor.")):
            raise ValueError("Invalid temperature entity")
    seen=set()
    for r in rooms:
        ident(r["id"])
        if r["id"] in seen or r["id"]=="__total__" or not isinstance(r.get("name"),str) or len(r["name"])>200:raise ValueError("Invalid room")
        seen.add(r["id"])
        for feld,art in (("sensor","temperature"),("thermostat","temperature"),("targetSensor","temperature"),("humiditySensor","humidity")):
            entity(r.get(feld,""),art)
        if "points" in r:
            if m["version"]<3 or not valid_polygon(r["points"]):raise ValueError("Invalid polygon or project format")
        else:
            rects=r["rects"]
            if not isinstance(rects,list) or not 1<=len(rects)<=30:raise ValueError("Invalid rectangles")
            for a in rects:
                if not isinstance(a,list) or len(a)!=4 or not finite(*a) or any(abs(v)>1000 for v in a) or min(a[2:])<=.01:raise ValueError("Invalid rectangle")
        for k,lo,hi in [("h",.1,20),("temp",-50,60),("actual",-50,60),("air",0,50),("ceilU",0,20),("floorU",0,20),("ceilT",-60,70),("floorT",-60,70)]:
            num(r,k,lo,hi)
        validate_ventilation(r)
        if "review" in r:
            review=r["review"]
            if m["version"]<10 or not isinstance(review,dict) or not {"geometry","thermal"}<=set(review)<={"geometry","objects","thermal","noRadiator"} or any(type(v) is not bool for v in review.values()) or "objects" not in review and review["thermal"] and not review["geometry"] or "objects" in review and m["version"]<12:raise ValueError("Invalid room review / project format")
        if not isinstance(r["walls"],dict) or len(r["walls"])>200:raise ValueError("Invalid walls")
        for w in r["walls"].values():
            num(w,"u",0,20);num(w,"neighborT",-60,70)
            if "thickness" in w:
                if m["version"]<3:raise ValueError("Wall thickness requires model format 3")
                num(w,"thickness",.01,3)
            if not isinstance(w.get("boundary"),str):raise ValueError("Invalid wall boundary")
    roomids=set(seen)
    if m["version"] < 2 and any(r.get("kind","heated")!="heated" for r in rooms):raise ValueError("Reference zones require model format 2")
    for r in rooms:
        if r.get("kind","heated") not in ("heated","shaft","chimney"):raise ValueError("Invalid zone type")
        if "zoneTempConfirmed" in r and not isinstance(r["zoneTempConfirmed"],bool):raise ValueError("Invalid reference confirmation")
    for i,r in enumerate(rooms):
        for b in rooms[i+1:]:
            if r.get("kind","heated")==b.get("kind","heated")=="heated":continue
            if any(polygon_overlap(a,v) for a in polygons(r) for v in polygons(b)):raise ValueError("Overlapping reference zone")
    for c in components:
        ident(c["id"]);ident(c["wall"])
        if c["id"] in seen or c["room"] not in roomids or c["type"] not in KINDS:raise ValueError("Invalid component")
        if c["type"] in ("radiator","ventilation") and next(r for r in rooms if r["id"]==c["room"]).get("kind","heated")!="heated":raise ValueError("Radiator or ventilation device in reference zone")
        validate_component_live(c)
        validate_heating(c)
        if "radiatorKind" in c and (c["type"]!="radiator" or c["radiatorKind"] not in ("10","11","21","21S","22","33","bath","custom")):raise ValueError("Invalid radiator kind")
        if "radiatorNominalConfirmed" in c and (c["type"]!="radiator" or type(c["radiatorNominalConfirmed"]) is not bool):raise ValueError("Invalid nominal confirmation")
        seen.add(c["id"])
        for k,lo,hi,default in [("width",.01,100,None),("height",.01,100,None),("offset",-100,100,None),("sill",0,100,None),("u",0,20,0),("qn",0,100000,0),("n",.1,5,1)]:
            num(c,k,lo,hi,default)
        validate_opening_thermal(c)
        if (m["version"]<13 or fenstermodus=="legacy") and any(p.get("kind")=="panel" and ("up" not in p or "panelPsi" not in p) for p in c.get("panes",[])):
            raise ValueError("Incomplete panel coefficients require explicit window calculation method in project format 13")
        validate_pane_leaves(c)
        if m["version"]<9 and uses_independent_leaves({"components":[c]}):
            raise ValueError("Independent facade leaves require model format 9")
        if m["version"]<7 and any(p.get("kind")=="panel" for p in c.get("panes",[])):
            raise ValueError("Opaque panel data requires model format 7")
        if m["version"]<8 and "doorMount" in c:
            raise ValueError("Door mounting requires model format 8")
    for k,lo,hi in [("outside",-80,70),("currentOutside",-80,70),("flow",0,150),("return",0,150)]:num(m,k,lo,hi)
    entity(m.get("outsideSensor",""),"outsideTemperature")
    outdoor = m.get("outdoorAreas",[])
    if not isinstance(outdoor,list) or len(outdoor)>100 or (outdoor and m["version"]<5):
        raise ValueError("Invalid outdoor areas")
    accepted=[]
    outside_ids=seen|{z["id"] for z in m.get("thermalZones",[]) if isinstance(z,dict) and isinstance(z.get("id"),str)}
    for a in outdoor:
        if not isinstance(a,dict) or set(a)-{"id","name","type","points","elevation","thickness"} or not isinstance(a.get("id"),str) or not re.fullmatch(r"outdoor-[a-zA-Z0-9_-]{1,80}",a["id"]) or a["id"] in outside_ids or not isinstance(a.get("name"),str) or not a["name"].strip() or len(a["name"])>120 or re.search(r"[\x00-\x1f\x7f]",a["name"]) or a.get("type") not in ("balcony","terrace","garden","outside") or not valid_polygon(a.get("points")) or abs(signed_area(a["points"]))<.01:
            raise ValueError("Invalid outdoor polygon")
        if "elevation" in a:num(a,"elevation",-100,100)
        if "thickness" in a:num(a,"thickness",.01,3)
        if any(polygon_overlap(a["points"],p) for r in rooms for p in polygons(r)) or any(polygon_overlap(a["points"],p) for p in accepted):
            raise ValueError("Outdoor area overlaps interior or another area")
        accepted.append(a["points"]);outside_ids.add(a["id"])
    validate_thermal_areas(m)
    validate_wall_groups(m)
    # Format 4 prevents older readers silently dropping new thermal fields.
    def has(obj,keys):
        return isinstance(obj,dict) and any(k in obj for k in keys)
    if m["version"]<4 and ("underlay" in m or "thermalZones" in m or any(r.get("targetSensor") or r.get("humiditySensor") or has(r,("ceilRef","floorRef","ceilPatches","floorPatches","ceilConstruction","floorConstruction","ventilation")) or any(has(w,("patches","uConstruction")) for w in r.get("walls",{}).values()) for r in rooms) or any(c["type"]=="ventilation" or has(c,("panes","shutterThermal","uConstruction","radiatorReference","fanCurve","hydraulic","contactSensor","hinge","openDirection","ventStatus","ventDirectionSensor","ventDirection","ventTempSensor")) for c in components)):
        raise ValueError("New thermal data requires model format 4")
    if m["version"]<5 and any(has(c,("shutterVariant","shutterDepth","windowWings")) for c in components):
        raise ValueError("Shutter mounting variants or window wings require model format 5")
    return m


def heizkoerper_referenz_passt(heizkoerper):
    referenz=heizkoerper.get("radiatorReference") or heizkoerper.get("badheizkoerperReferenz")
    if not referenz:return True
    hoehe,breite=heizkoerper.get("height"),heizkoerper.get("width")
    qn,exponent=heizkoerper.get("qn"),heizkoerper.get("n")
    if not isinstance(referenz,dict) or not finite(hoehe,breite,qn,exponent,referenz.get("height"),referenz.get("length")) or abs(referenz["height"]-hoehe)>1e-8 or abs(referenz["length"]-breite)>1e-8:return False
    typ=referenz.get("type")
    if not isinstance(typ,str):return False
    badreihe=HEIZKOERPER_KATALOG["bad"].get(typ)
    referenztyp="bath" if badreihe is not None else typ
    bauart=heizkoerper.get("radiatorKind")
    if not (bauart in (None,"custom",referenztyp) or bauart=="21" and referenztyp=="21S"):return False
    hoehe_mm=math.floor(hoehe*1000+.5)
    if abs(hoehe*1000-hoehe_mm)>.001:return False
    if badreihe is not None:
        breite_mm=math.floor(breite*1000+.5)
        if abs(breite*1000-breite_mm)>.001:return False
        daten=badreihe.get(str(hoehe_mm),{}).get(str(breite_mm))
        if daten is None:return False
        soll_qn,soll_n=daten
    else:
        daten=HEIZKOERPER_KATALOG["platten"].get(typ,{}).get(str(hoehe_mm))
        if daten is None or not .4<=breite<=(2 if typ=="10" and hoehe_mm==900 else 3):return False
        cent=daten[0]*breite*100
        # JS Math.round for the positive power value (ties towards +infinity).
        ganz=math.floor(cent)
        soll_qn=(ganz+(cent-ganz>=.5))/100
        soll_n=daten[1]
    return abs(qn-soll_qn)<=1e-8 and abs(exponent-soll_n)<=1e-8

def heizkoerper_nennwerte_freigegeben(heizkoerper):
    if not isinstance(heizkoerper,dict) or heizkoerper.get("type")!="radiator":return False
    qn,exponent=heizkoerper.get("qn"),heizkoerper.get("n")
    return heizkoerper.get("radiatorNominalConfirmed") is True and finite(qn,exponent) and 0<qn<=100000 and .1<=exponent<=5 and heizkoerper_referenz_passt(heizkoerper)

def heizkoerper_koerpermasse(c):
    # Missing legacy dimensions may use the drawing default; supplied invalid values may not.
    tiefe=c.get("visualDepth",.13)
    mitte=c.get("visualWallOffset",.1)
    if not finite(tiefe) or not .01<=tiefe<=2:raise ValueError("Invalid radiator body depth: 0.01 to 2 m required")
    if not finite(mitte) or not 0<=mitte<=.6:raise ValueError("Invalid radiator center offset: 0 to 0.6 m required")
    return tiefe,mitte

def validate_heating(c):
    if c["type"]=="radiator":heizkoerper_koerpermasse(c)
    if "thermostatMount" in c:
        m=c["thermostatMount"]
        if c["type"]!="radiator" or not isinstance(m,dict) or set(m)!={"side","level","axis"} or m.get("side") not in ("left","right") or m.get("level") not in ("top","bottom") or m.get("axis") not in ("room","along","vertical"):raise ValueError("Invalid thermostat mounting")
    ref=c.get("radiatorReference")
    if "radiatorReference" in c:
        if c["type"]!="radiator" or not isinstance(ref,dict) or ref.get("type") not in ("10","11","21S","22","33") or not finite(ref.get("height"),ref.get("length")) or not .3<=ref["height"]<=.95 or not .4<=ref["length"]<=3:raise ValueError("Invalid radiator reference")
        if ref["type"]=="10" and (not any(abs(ref["height"]-h)<=.000001 for h in (.5,.55,.6,.9)) or ref["height"]>.899999 and ref["length"]>2):raise ValueError("Invalid Type 10 catalog dimensions")
    if "badheizkoerperReferenz" in c:
        ref=c["badheizkoerperReferenz"]
        if c["type"]!="radiator" or "radiatorReference" in c or not isinstance(ref,dict) or not finite(ref.get("height"),ref.get("length")):raise ValueError("Invalid bath radiator reference")
        kind=ref.get("type");bath_sizes={"flores2025":((862,1222,1537,1807),(450,500,600,750)),"santoriniM2025":((714,1134,1470,1764),(400,500,600,750,900))}
        if not isinstance(kind,str) or kind not in bath_sizes:raise ValueError("Invalid bath radiator reference")
        h,w=ref["height"]*1000,ref["length"]*1000
        if not any(abs(h-v)<=.001 for v in bath_sizes[kind][0]) or not any(abs(w-v)<=.001 for v in bath_sizes[kind][1]):raise ValueError("Invalid bath radiator reference")
    if "fanCurve" in c:
        f=c["fanCurve"]
        if c["type"]!="radiator" or not isinstance(f,dict) or not isinstance(f.get("enabled"),bool) or not finite(f.get("extraQN"),f.get("n")) or not 0<=f["extraQN"]<=100000 or not .1<=f["n"]<=5 or not isinstance(f.get("source"),str) or len(f["source"])>200:raise ValueError("Invalid radiator fan curve")
    if "hydraulic" in c:
        h=c["hydraulic"]
        if c["type"]!="radiator" or not isinstance(h,dict) or not isinstance(h.get("valve"),str) or len(h["valve"])>200 or "dpKPa" not in h or h.get("dpKPa") is not None and (not finite(h.get("dpKPa")) or not .1<=h["dpKPa"]<=300) or not isinstance(h.get("curve"),list) or len(h["curve"])>30:raise ValueError("Invalid hydraulic data")
        mode=h.get("mode","kv")
        if mode not in ("kv","flow"):raise ValueError("Invalid valve mode")
        seen=set()
        for row in h["curve"]:
            if not isinstance(row,list) or len(row)!=(4 if mode=="flow" else 2) or not isinstance(row[0],str) or not row[0].strip() or len(row[0])>40 or row[0] in seen or not finite(*row[1:]) or (not (.1<=row[1]<=10000 and .1<=row[2]<=row[3]<=300) if mode=="flow" else not .0001<=row[1]<=20):raise ValueError("Invalid valve preset")
            seen.add(row[0])


def heizkoerper_luefter_freigegeben(heizkoerper):
    f=heizkoerper.get("fanCurve",{})
    return heizkoerper.get("type")=="radiator" and isinstance(f,dict) and f.get("enabled") is True and finite(f.get("extraQN"),f.get("n")) and 0<=f["extraQN"]<=100000 and .1<=f["n"]<=5 and isinstance(f.get("source"),str) and bool(f["source"].strip())

def radiator_power(c,flow,ret,temp,include_fan=True,potenz=None):
    qn,n=c.get("qn",0),c.get("n",1)
    if not finite(flow,ret,temp,qn,n):return None
    if flow<ret:return None
    if flow==temp and ret==temp:return 0
    if ret<=temp:return None
    d=((flow+ret)/2-temp)/50
    f=c.get("fanCurve",{})
    potenz = pow if potenz is None else potenz
    return qn*potenz(d,n)+(f["extraQN"]*potenz(d,f["n"]) if include_fan is True and heizkoerper_luefter_freigegeben(c) else 0)


def special(raum):
    return raum.get('kind', 'heated') != 'heated'


def heiztemperatur_aus_raumlast(m, raumlast, optionen):
    """Inverse der vorhandenen Heizkörperleistung. Keine Geometrie, HA, Regelung oder Speicherung."""
    art, spreizung, ruecklauf, max_vorlauf = (optionen.get("ruecklaufArt"), optionen.get("spreizung"), optionen.get("ruecklauf"), optionen.get("maxVorlauf", 90))
    berechnet = art == "spread"
    def gueltig(wert, lo, hi):
        return type(wert) in (int, float) and math.isfinite(wert) and lo <= wert <= hi
    def ergebnis(status, rows, **extra):
        return {"status": status, "rooms": rows, "flow": None, "return": None, "load": raumlast.get("total"), **extra}
    if art not in ("spread", "fixed") or not gueltig(max_vorlauf, 10, 150) or not ((gueltig(spreizung, 0, 0) or gueltig(spreizung, .1, 60)) if berechnet else gueltig(ruecklauf, 0, 150)):
        return ergebnis("invalid", [])
    heated = [r for r in raumlast.get("rooms", []) if not special(r["r"])]
    heizkoerper = {}
    raeume = {raum["id"]:raum for raum in m.get("rooms", [])}
    for c in m.get("components", []):
        if c.get("type") == "radiator":
            heizkoerper.setdefault(c.get("room"), []).append(c)
    rows = []
    for r in heated:
        name, load, temp = r["r"]["name"], r.get("load"), r.get("T")
        if not finite(load, temp):
            rows.append({"name": name, "status": "unknown", "load": None})
            continue
        if load <= 1e-8:
            rows.append({"name": name, "status": "off", "load": 0, "flow": None})
            continue
        if berechnet and spreizung == 0:
            return ergebnis("invalid", [])
        cs = heizkoerper.get(r["r"]["id"], [])
        pruefpunkte=heizkoerper_pruefpunkte(raeume.get(r["r"]["id"],r["r"]),cs) if m.get("version",1)>=10 else []
        if pruefpunkte or (m.get("version", 1) >= 10 and r.get("thermalReview", {}).get("emitterReady") is False) or any(not gueltig(c.get("qn"), 0, 1000000) or not gueltig(c.get("n"), .1, 5) for c in cs):
            rows.append({"name": name, "status": "unknown", "load": load, **({"issues":pruefpunkte} if pruefpunkte else {})})
            continue
        low = temp + spreizung + .1 if berechnet else ruecklauf + .1
        def capacity(t):
            # One evaluation has the same excess temperature for each emitter.
            # Cache only identical exponent terms, preserving exact summation order.
            potenzen = {}
            rueck = t-spreizung if berechnet else ruecklauf
            def potenz(basis, exponent):
                if exponent not in potenzen:
                    potenzen[exponent] = pow(basis, exponent)
                return potenzen[exponent]
            return sum(radiator_power(c, t, rueck, temp, potenz=potenz) for c in cs)
        unmoeglich = low > max_vorlauf or (not berechnet and ruecklauf < temp + .1)
        if not cs or unmoeglich or capacity(max_vorlauf) < load - 1e-7:
            rows.append({"name": name, "status": "insufficient", "load": load, "maxPower": 0 if unmoeglich else capacity(max_vorlauf)})
            continue
        lo, hi = low, max_vorlauf
        for _ in range(60):
            mid = (lo + hi) / 2
            if capacity(mid) < load:
                lo = mid
            else:
                hi = mid
        rows.append({"name": name, "status": "ok", "load": load, "flow": hi, "minReturn": capacity(low) >= load})
    if not heated or any(r["status"] in ("unknown", "insufficient") for r in rows):
        return ergebnis("infeasible", rows, limiting=", ".join(r["name"] for r in rows if r["status"] in ("unknown", "insufficient")))
    needed = sorted((r for r in rows if r["status"] == "ok"), key=lambda r: -r["flow"])
    if not needed:
        return ergebnis("off", rows, load=0)
    flow = needed[0]["flow"]
    return ergebnis("ok", rows, flow=flow, **{"return": flow-spreizung if berechnet else ruecklauf}, limiting=", ".join(r["name"] for r in needed if abs(r["flow"]-flow)<.01), minReturn=needed[0]["minReturn"])


def validate_wall_material_metadata(m):
    defaults=m.get("wallMaterialDefaults",{})
    if not isinstance(defaults,dict) or set(defaults)-{"inside","outside","neighbor"}:raise ValueError("Invalid wall material defaults")
    for value in defaults.values():
        if not isinstance(value,dict) or set(value)!={"name","lambda","provenance"} or not isinstance(value["name"],str) or not value["name"].strip() or len(value["name"])>80 or not finite(value["lambda"]) or not .001<=value["lambda"]<=500 or value["provenance"] not in ("derived","estimated"):raise ValueError("Invalid wall material default")
    for room in m["rooms"]:
        for p in room["walls"].values():
            if "uProvenance" in p and p["uProvenance"] not in ("measured","derived","estimated","confirmed","manufacturer"):raise ValueError("Invalid U-value provenance")
            if p.get("uProvenance") in ("confirmed","manufacturer") and (m["version"]<13 or not finite(p.get("u")) or not 0<p["u"]<=20 or any(k in p for k in ("wallGroup","uConstruction","uThicknessLinked","uMaterialGroup"))):raise ValueError("Confirmed free U-value provenance requires positive individual U-value and format 13")
            if "uMaterialGroup" in p and (not isinstance(p["uMaterialGroup"],str) or p["uMaterialGroup"] not in defaults or p.get("uThicknessLinked") is not True):raise ValueError("Invalid wall material group")
            if "uThicknessLinked" in p:
                k=p.get("uConstruction");layers=k.get("layers") if isinstance(k,dict) else None
                if p["uThicknessLinked"] is not True or p.get("uProvenance") not in ("derived","estimated") or "wallGroup" in p or not isinstance(k,dict) or k.get("method")!="layers" or not isinstance(layers,list) or len(layers)!=1 or not isinstance(layers[0],dict):raise ValueError("Invalid thickness-linked U-value")
                layer=layers[0]
                if not finite(layer.get("cm"),layer.get("lambda"),k.get("ri"),k.get("re"),k.get("u"),p.get("u")) or layer["cm"]<=0 or not .001<=layer["lambda"]<=500 or min(k["ri"],k["re"])<0 or max(k["ri"],k["re"])>2 or not 0<p["u"]<=20 or abs(p["u"]-k["u"])>1e-6 or abs(p["u"]-round(1/(k["ri"]+k["re"]+layer["cm"]/100/layer["lambda"]),6))>1e-6:raise ValueError("Invalid thickness-linked U calculation")

def validate_wall_groups(m):
    validate_wall_material_metadata(m)
    if "windowThermalDefaults" in m:
        values=m["windowThermalDefaults"]
        if not isinstance(values,dict) or set(values)!={"uf","ug"} or not all(finite(values[key]) and 0<values[key]<=20 for key in ("uf","ug")):raise ValueError("Invalid global window U-values")
    groups=m.get("wallGroups")
    members=any("wallGroup" in p for r in m["rooms"] for p in r["walls"].values())
    if "wallGroups" not in m and not members:
        return
    if m["version"]<6 or not isinstance(groups,list) or len(groups)>50:
        raise ValueError("Wall groups require model format 6, maximum 50 groups")
    known={};names=set()
    for g in groups:
        if not isinstance(g,dict) or set(g) not in ({"id","name","u"},{"id","name","u","material"}) or not isinstance(g["id"],str) or not re.fullmatch(r"wg-[A-Za-z0-9_-]{1,60}",g["id"]):
            raise ValueError("Invalid wall group identifier")
        name=g["name"]
        if not isinstance(name,str) or not name.strip() or name.strip()!=name or len(name.encode("utf-16-le"))//2>100 or any(ord(c)<32 for c in name) or g["id"] in known or name in names or not finite(g["u"]) or not 0<=g["u"]<=20:
            raise ValueError("Invalid or duplicate wall group")
        if g["id"].startswith("wg-standard-dicke-"):
            if g["id"]=="wg-standard-dicke-offen":
                if g["u"]!=0:raise ValueError("Invalid unmatched wall thickness group")
            else:
                match=re.fullmatch(r"wg-standard-dicke-(inside|outside|neighbor)-([0-9]+)",g["id"])
                if not match or not 10<=int(match.group(2))<=3000 or str(int(match.group(2)))!=match.group(2) or g["u"]<=0:raise ValueError("Invalid wall thickness template")
        if "material" in g:
            match=re.fullmatch(r"wg-standard-dicke-(inside|outside|neighbor)-([0-9]+)",g["id"])
            material=g["material"]
            if m["version"]<13 or not match or not isinstance(material,dict) or set(material)!={"name","lambda","provenance"} or not isinstance(material["name"],str) or not material["name"].strip() or material["name"].strip()!=material["name"] or len(material["name"].encode("utf-16-le"))//2>80 or not finite(material["lambda"]) or not .001<=material["lambda"]<=500 or material["provenance"] not in ("derived","estimated"):
                raise ValueError("Invalid material wall thickness template")
            rsi,rse=.13,.04 if match.group(1)=="outside" else .13
            u=math.floor(1/(rsi+int(match.group(2))/1000/material["lambda"]+rse)*1e6+.5)/1e6
            if not 0<u<=20 or abs(g["u"]-u)>1e-8:raise ValueError("Invalid material wall thickness U-value")
        known[g["id"]]=g;names.add(name)
    if any(key.startswith("wg-standard-dicke-") for key in known) and "wg-standard-dicke-offen" not in known:raise ValueError("Missing unmatched wall thickness group")
    rooms={r["id"]:r for r in m["rooms"]};geos={rid:geometry(r) for rid,r in rooms.items()}
    validated=set()
    for rid,r in rooms.items():
        walls={w["id"]:w for w in geos[rid][1]}
        for wid,p in r["walls"].items():
            if "wallGroup" not in p:
                continue
            group=p["wallGroup"]
            if not isinstance(group,str) or group not in known or wid not in walls or not finite(p.get("u")) or abs(p["u"]-known[group]["u"])>1e-8 or "uConstruction" in p:
                raise ValueError("Wall group membership or materialized U-value inconsistent")
            if (rid,wid) in validated:
                continue
            queue=[(r,walls[wid])];seen=set()
            while queue:
                rr,w=queue.pop()
                ref=(rr["id"],w["id"])
                if ref in seen:
                    continue
                seen.add(ref);prop=rr["walls"].get(w["id"],{})
                if ("wallGroup" in prop and prop["wallGroup"]!=group) or (finite(prop.get("u")) and abs(prop["u"]-known[group]["u"])>1e-8):
                    raise ValueError("Connected walls have conflicting wall groups or U-values")
                for oid,other in rooms.items():
                    if oid==rr["id"]:
                        continue
                    for a in geos[oid][1]:
                        if wall_contact(rr,w,other,a) and min(w["hi"],a["hi"])-max(w["lo"],a["lo"])>.001:
                            if (oid,a["id"]) not in seen:
                                queue.append((other,a))
            validated.update(seen)


def geometry(r):
    # JS Math.round semantics (used by the editor's 1 mm quantization).
    q=lambda x: math.floor(x*1000+.5)/1000
    if "points" in r:
        points=r["points"]
        area=signed_area(points);sign=1 if area>0 else -1
        walls=[]
        for i,(p,end) in enumerate(edges(points)):
            dx,dy=end[0]-p[0],end[1]-p[1]
            length=math.hypot(dx,dy)
            normal=(sign*dy/length,-sign*dx/length)
            a,b=(p,end) if tuple(p)<tuple(end) else (end,p)
            tangent=((b[0]-a[0])/length,(b[1]-a[1])/length)
            lo=dot(a,tangent)
            side=("e" if normal[0]>0 else "w") if abs(normal[0])>abs(normal[1]) else ("s" if normal[1]>0 else "n")
            walls.append(dict(id="p"+str(i),side=side,f=dot(a,normal),lo=lo,hi=lo+length,length=length,a=a,b=b,normal=normal,tangent=tangent))
        return round(abs(area),6),walls
    rects=r["rects"]
    xs=sorted({q(x) for a in rects for x in (a[0],a[0]+a[2])})
    ys=sorted({q(y) for a in rects for y in (a[1],a[1]+a[3])})
    def inside(x,y):return any(a[0]-1e-8<x<a[0]+a[2]+1e-8 and a[1]-1e-8<y<a[1]+a[3]+1e-8 for a in rects)
    area=0; groups={}
    def add(side,f,a,b):groups.setdefault((side,f),[]).append((a,b))
    for i,(x,x2) in enumerate(zip(xs,xs[1:])):
        for j,(y,y2) in enumerate(zip(ys,ys[1:])):
            mx,my=(x+x2)/2,(y+y2)/2
            if not inside(mx,my):continue
            area+=(x2-x)*(y2-y)
            if j==0 or not inside(mx,(ys[j-1]+y)/2):add("n",y,x,x2)
            if j==len(ys)-2 or not inside(mx,(y2+ys[j+2])/2):add("s",y2,x,x2)
            if i==0 or not inside((xs[i-1]+x)/2,my):add("w",x,y,y2)
            if i==len(xs)-2 or not inside((x2+xs[i+2])/2,my):add("e",x2,y,y2)
    walls=[];counts={}
    for (side,f),parts in sorted(groups.items()):
        merged=[]
        for a,b in sorted(parts):
            if merged and abs(merged[-1][1]-a)<1e-6:merged[-1][1]=b
            else:merged.append([a,b])
        for lo,hi in merged:
            index=counts.get(side,0);counts[side]=index+1
            normal={"n":(0,-1),"s":(0,1),"w":(-1,0),"e":(1,0)}[side]
            tangent=(1,0) if side in ("n","s") else (0,1)
            a,b=((lo,f),(hi,f)) if side in ("n","s") else ((f,lo),(f,hi))
            walls.append(dict(id=side+str(index),side=side,f=f,lo=lo,hi=hi,length=q(hi-lo),a=a,b=b,normal=normal,tangent=tangent))
    return round(area,6),walls

def heat_opening(c):
    return c["type"] not in ("radiator","ventilation") and not (c["type"]=="shutter" and c.get("shutterVariant")=="vorbau")


OPERATIONS={"turnLeft","turnRight","tilt","tiltTurnLeft","tiltTurnRight"}

def validate_pane_leaves(c):
    ids=set()
    contacts={c["contactSensor"]} if c.get("contactSensor") else set()
    for p in c.get("panes",[]):
        if "leaf" not in p:
            continue
        l=p["leaf"]
        if c.get("type") not in ("window","balcony") or p.get("kind")=="panel" or not isinstance(l,dict) or set(l)-{"id","operation","direction","contactSensor","role"}:
            raise ValueError("Invalid facade leaf")
        ident,op,direction,sensor=(l.get(k) for k in ("id","operation","direction","contactSensor"))
        if not isinstance(ident,str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}",ident) or ident in ("__proto__","prototype","constructor") or ident in ids or not isinstance(op,str) or op not in OPERATIONS or ("role" in l and l["role"] not in ("window","door")) or (l.get("role")=="door" and op=="tilt") or direction not in ("inward","outward") or not isinstance(sensor,str) or sensor and (len(sensor)>255 or not re.fullmatch(r"binary_sensor\.[a-z0-9_]+",sensor) or sensor in contacts):
            raise ValueError("Invalid or duplicate facade leaf")
        ids.add(ident)
        if sensor:
            contacts.add(sensor)
    return True

def uses_independent_leaves(model):
    return any("leaf" in p for c in model.get("components",[]) for p in c.get("panes",[]))

def validate_opening_thermal(c):
    for key, maximum in (("glassW",100),("glassH",100),("glassLeft",100),("glassBottom",100),("ug",20),("uf",20),("psi",5)):
        if key in c and (not finite(c[key]) or not 0<=c[key]<=maximum):
            raise ValueError("Invalid "+key)
    if "windowWings" in c:
        wings=c["windowWings"]
        if c["type"] not in ("window","balcony") or not isinstance(wings,list) or not 1<=len(wings)<=3 or any(not isinstance(a,str) or a not in ("unknown","fixed","turnLeft","turnRight","tilt","tiltTurnLeft","tiltTurnRight") for a in wings):
            raise ValueError("Invalid window wing configuration")
    if "shutterVariant" in c and (c["type"]!="shutter" or c["shutterVariant"] not in ("aufsatz","sturz","vorbau")):
        raise ValueError("Invalid shutter mounting variant")
    if "shutterDepth" in c and (c["type"]!="shutter" or c.get("shutterVariant") not in ("aufsatz","vorbau") or not finite(c["shutterDepth"]) or not .01<=c["shutterDepth"]<=.8):
        raise ValueError("Invalid shutter mounting depth")
    if "panes" in c:
        panes=c["panes"]
        if c["type"] not in ("window","balcony") or not isinstance(panes,list) or not 1<=len(panes)<=24:
            raise ValueError("Invalid multi-pane window data")
        for i,p in enumerate(panes):
            if not isinstance(p,dict) or not finite(*(p.get(k) for k in ("left","bottom","width","height"))):
                raise ValueError("Invalid glass rectangle")
            x,z,w,h=(p[k] for k in ("left","bottom","width","height"))
            if x<0 or z<0 or w<.01-1e-8 or h<.01-1e-8 or x+w>c["width"]+1e-8 or z+h>c["height"]+1e-8:
                raise ValueError("Pane outside window")
            for k,high in (("ug",20),("psi",5)):
                if k in p and (not finite(p[k]) or not 0<=p[k]<=high):
                    raise ValueError("Invalid pane conductance")
            if p.get("kind")=="panel":
                if any(k in p and (not finite(p[k]) or not 0<=p[k]<=maximum) for k,maximum in (("up",20),("panelPsi",5))) or "ug" in p or "psi" in p:
                    raise ValueError("Opaque panel requires explicit Up and panel edge value")
            elif any(k in p for k in ("kind","up","panelPsi")):
                raise ValueError("Invalid pane material")
            for a in panes[:i]:
                dx=min(x+w,a["left"]+a["width"])-max(x,a["left"])
                dz=min(z+h,a["bottom"]+a["height"])-max(z,a["bottom"])
                if (dx>1e-8 and dz>-.001+1e-8) or (dz>1e-8 and dx>-.001+1e-8):
                    raise ValueError("Overlapping panes or bars narrower than 1 mm")
    if "shutterThermal" in c:
        t=c["shutterThermal"]
        if c["type"]!="shutter" or not isinstance(t,dict):
            raise ValueError("Invalid shutter thermal model")
        vals=tuple(t.get(k) for k in ("rMaterial","rsi","rse"))
        if not finite(*vals) or any(v<0 or v>100 for v in vals) or sum(vals)<.05:
            raise ValueError("Invalid shutter resistance")


def fenster_wert_methode(m):
    if "windowThermalMode" not in m:return "legacy"
    modus=m["windowThermalMode"]
    if modus not in ("pauschal","detail"):raise ValueError("Invalid window calculation method")
    return modus


def bauteil_uwert(m,c):
    return uw(c,fenster_wert_methode(m))


def gleicher_oeffnungs_u(m,a,b):
    x,y=bauteil_uwert(m,a),bauteil_uwert(m,b)
    return (x is None and y is None) or (finite(x,y) and abs(x-y)<.0005)


def fenster_wert_signatur(m,c):
    modus=fenster_wert_methode(m)
    return {"windowThermalMode":modus} if modus!="legacy" and c["type"] in ("window","balcony") else {}


def fenster_waermestatus(c, modus):
    """Explicit selection; a partial or missing detail value is never a scalar fallback."""
    if modus not in ("legacy", "pauschal", "detail"):
        raise ValueError("Invalid window calculation method")
    positiv=lambda v: finite(v) and v>0
    if modus=="pauschal" or c["type"] not in ("window","balcony"):
        wert=c.get("u")
        return {"quelle":"pauschal" if positiv(wert) else "offen","uw":wert if positiv(wert) else None,"freigabefaehig":positiv(wert)}
    try:
        A=c["width"]*c["height"]
        if not positiv(A):raise ValueError("Invalid window area")
        validate_opening_thermal(c)
        if "panes" in c:
            Af=A-sum(p["width"]*p["height"] for p in c["panes"])
            gueltig=Af<=1e-8 or positiv(c.get("uf"))
            for p in c["panes"]:
                if p.get("kind")=="panel":gueltig=gueltig and positiv(p.get("up")) and finite(p.get("panelPsi")) and p["panelPsi"]>=0
                else:
                    psi=p.get("psi",c.get("psi"))
                    gueltig=gueltig and positiv(p.get("ug",c.get("ug"))) and finite(psi) and psi>=0
        else:
            gw,gh,ug,uf,psi=(c.get(k) for k in ("glassW","glassH","ug","uf","psi"))
            vollstaendige_eingabe=finite(gw,gh,ug,uf,psi) and 0<gw<=c["width"] and 0<gh<=c["height"]
            detail_angefangen=finite(gw,gh) and any(k in c for k in ("ug","uf","psi"))
            if modus=="legacy" and not vollstaendige_eingabe and not detail_angefangen:
                wert=c.get("u");fertig=positiv(wert)
                return {"quelle":"pauschal" if fertig else "offen","uw":wert if fertig else None,"freigabefaehig":fertig}
            gueltig=vollstaendige_eingabe and ug>0 and psi>=0 and (A-gw*gh<=1e-8 or uf>0)
        wert=fenster_detail_uw(c) if gueltig else None
        fertig=positiv(wert)
    except (ValueError,TypeError,KeyError,ZeroDivisionError):
        fertig=False;wert=None
    return {"quelle":"detail" if fertig else "detail-offen","uw":wert if fertig else None,"freigabefaehig":fertig}


def uw(c, modus="legacy"):
    if c["type"] in ("window","balcony"):
        if modus=="legacy":validate_opening_thermal(c)
        return fenster_waermestatus(c,modus)["uw"]
    if "shutterThermal" in c:
        validate_opening_thermal(c)
        return 1/sum(c["shutterThermal"][k] for k in ("rMaterial","rsi","rse"))
    return c.get("u",0)


def fenster_detail_uw(c):
    A=c["width"]*c["height"]
    if "panes" in c:
        glass_panes=[p for p in c["panes"] if p.get("kind")!="panel"]
        panels=[p for p in c["panes"] if p.get("kind")=="panel"]
        ag=sum(p["width"]*p["height"] for p in glass_panes)
        ap=sum(p["width"]*p["height"] for p in panels)
        af=max(0,A-ag-ap)
        if (af>1e-8 and not finite(c.get("uf"))) or any(not finite(p.get("ug",c.get("ug")),p.get("psi",c.get("psi"))) for p in glass_panes) or any(not finite(p.get("up"),p.get("panelPsi")) for p in panels):
            return None
        glass=sum(p["width"]*p["height"]*p.get("ug",c.get("ug")) for p in glass_panes)
        opaque=sum(p["width"]*p["height"]*p["up"] for p in panels)
        edge=sum(2*(p["width"]+p["height"])*p.get("psi",c.get("psi")) for p in glass_panes)+sum(2*(p["width"]+p["height"])*p["panelPsi"] for p in panels)
        return (glass+opaque+(af*c["uf"] if af>1e-8 else 0)+edge)/A
    gw,gh,ug,uf,psi=(c.get(k) for k in ("glassW","glassH","ug","uf","psi"))
    if c["type"] in ("window","balcony") and finite(gw,gh,ug,uf,psi) and 0<gw<=c["width"] and 0<gh<=c["height"]:
        ag=gw*gh
        return (ag*ug+(A-ag)*uf+2*(gw+gh)*psi)/A
    return None

def wall_contact(r,w,other,a,legacy=False):
    if dot(w["normal"],a["normal"])>=-.99999:
        return False
    distance=dot((a["a"][0]-w["a"][0],a["a"][1]-w["a"][1]),w["normal"])
    own=r["walls"].get(w["id"],{}).get("thickness")
    remote=other["walls"].get(a["id"],{}).get("thickness")
    if abs(distance)<=.0005:return True
    if distance>=-.0005 and any(finite(t) and abs(distance-t)<=.005 for t in (own,remote)):return True
    return legacy and own is None and remote is None and -.001<=distance<=.22 and min(a["hi"],w["hi"])-max(a["lo"],w["lo"])>=w["length"]-.02


def wall_sections(r,w,rooms,geos,default_inside=1,kontaktdaten=None):
    contacts=wandkontakte(r,w,rooms,geos) if kontaktdaten is None else kontaktdaten
    bounds=sorted({w["lo"],w["hi"],*(x for c in contacts for x in c[:2])})
    sections=[]
    for lo,hi in zip(bounds,bounds[1:]):
        mid=(lo+hi)/2
        matching=[c for c in contacts if c[0]<mid<c[1]]
        if not matching:
            sections.append(dict(lo=lo,hi=hi,z0=0,z1=r["h"]))
            continue
        _,_,other,a=matching[0]
        h=min(r["h"],other["h"])
        own=r["walls"].get(w["id"],{}).get("u");remote=other["walls"].get(a["id"],{}).get("u")
        t1=r["walls"].get(w["id"],{}).get("thickness");t2=other["walls"].get(a["id"],{}).get("thickness")
        geometry_conflict=len(matching)>1 or (finite(t1,t2) and abs(t1-t2)>.0005)
        conflict=geometry_conflict or (finite(own,remote) and abs(own-remote)>.0005)
        u=None if conflict else own if own is not None else remote if remote is not None else default_inside
        sections.append(dict(lo=lo,hi=hi,z0=0,z1=h,contact=other,wall=a,u=u,conflict=conflict,geometry_conflict=geometry_conflict))
        if r["h"]>h+.001:sections.append(dict(lo=lo,hi=hi,z0=h,z1=r["h"]))
    return sections

def section_openings(m,r,w,s,geometry_only=False,kontext=None):
    def source(rr,ww):
        out=[]
        kandidaten=kontext.bauteile(rr,ww) if kontext is not None else (c for c in m["components"] if c["room"]==rr["id"] and c["wall"]==ww["id"])
        for c in kandidaten:
            if not heat_opening(c):continue
            lo=ww["lo"]+c["offset"]
            out.append(dict(c,lo=lo,hi=lo+c["width"],z0=c["sill"],z1=c["sill"]+c["height"],_r=rr,_w=ww))
        return out
    all_openings=source(r,w)
    if s.get("contact"):all_openings+=source(s["contact"],s["wall"])
    out=[]
    conflict=any(c["lo"]<c["_w"]["lo"]-.001 or c["hi"]>c["_w"]["hi"]+.001 or c["z0"]<0 or c["z1"]>c["_r"]["h"]+.001 for c in all_openings)
    for c in all_openings:
        lo=max(s["lo"],c["lo"]);hi=min(s["hi"],c["hi"]);z0=max(s["z0"],c["z0"]);z1=min(s["z1"],c["z1"])
        if hi-lo<=.0005 or z1-z0<=.0005:continue
        a=dict(c,lo=lo,hi=hi,z0=z0,z1=z1,area=(hi-lo)*(z1-z0))
        duplicate=next((b for b in out if all(abs(a[k]-b[k])<.0005 for k in ("lo","hi","z0","z1"))),None)
        if duplicate and duplicate["room"]!=a["room"] and duplicate["type"]==a["type"] and (geometry_only or gleicher_oeffnungs_u(m,duplicate,a)):continue
        if any(min(a["hi"],b["hi"])-max(a["lo"],b["lo"])>.0005 and min(a["z1"],b["z1"])-max(a["z0"],b["z0"])>.0005 for b in out):conflict=True
        out.append(a)
    return out,conflict


class BerechnungsKontext:
    """One read-only projection of an immutable model, discarded after each operation."""
    def __init__(self,modell,geos=None,rooms=None):
        self.modell=modell
        self.raeume=rooms if rooms is not None else {r['id']:r for r in modell['rooms']}
        self.geometrien=geos if geos is not None else {rid:geometry(r) for rid,r in self.raeume.items()}
        self._kontakte={}
        self._abschnitte={}
        self._oeffnungen={}
        self._objekte_raum=None
        self._objekte_wand=None

    def bauteile(self,raum,wand=None):
        # Index original objects, not a second store or normalized copy.
        if self._objekte_raum is None:
            self._objekte_raum={};self._objekte_wand={}
            for objekt in self.modell['components']:
                self._objekte_raum.setdefault(objekt['room'],[]).append(objekt)
                self._objekte_wand.setdefault((objekt['room'],objekt['wall']),[]).append(objekt)
        return self._objekte_raum.get(raum['id'],()) if wand is None else self._objekte_wand.get((raum['id'],wand['id']),())

    def kontakte(self,raum,wand):
        key=raum['id'],wand['id']
        if key not in self._kontakte:self._kontakte[key]=wandkontakte(raum,wand,self.raeume,self.geometrien)
        return self._kontakte[key]

    def abschnitte(self,raum,wand,default_inside=1):
        # Preserve the legacy calculation fallback separately from validation.
        key=raum['id'],wand['id'],default_inside
        if key not in self._abschnitte:self._abschnitte[key]=wall_sections(raum,wand,self.raeume,self.geometrien,default_inside,kontaktdaten=self.kontakte(raum,wand))
        return self._abschnitte[key]

    def oeffnungen(self,raum,wand,abschnitt,nur_geometrie=False):
        # Opening projection depends on section geometry, not its fallback U-value.
        kontakt=abschnitt.get('contact')
        key=(raum['id'],wand['id'],abschnitt['lo'],abschnitt['hi'],abschnitt['z0'],abschnitt['z1'],kontakt['id'] if kontakt else None,abschnitt['wall']['id'] if kontakt else None,nur_geometrie)
        if key not in self._oeffnungen:self._oeffnungen[key]=section_openings(self.modell,raum,wand,abschnitt,nur_geometrie,self)
        return self._oeffnungen[key]


# Independent thermal references (no added heated area) and opaque U patches.
def thermal_range(n,lo,hi):
    return finite(n) and lo<=n<=hi

def patch_rect(p):
    return p["x"],p["y"],p["width"],p["height"]

def rectangle_intersection(a,b):
    return max(0,min(a[0]+a[2],b[0]+b[2])-max(a[0],b[0]))*max(0,min(a[1]+a[3],b[1]+b[3])-max(a[1],b[1]))

def patch_coverage(r,p):
    # Clip horizontal scan intervals and integrate the exact union. Geometry
    # consists of one simple polygon or a union of axis-aligned rectangles.
    ps=polygons(r);points=[a for poly in ps for a in poly]
    x=min(a[0] for a in points)+p["x"];y=min(a[1] for a in points)+p["y"]
    x2=x+p["width"];y2=y+p["height"]
    ys={y,y2}|{a[1] for a in points if y<a[1]<y2}
    for poly in ps:
        for a,b in edges(poly):
            if a[0]==b[0]:continue
            for xx in (x,x2):
                t=(xx-a[0])/(b[0]-a[0])
                if 0<t<1:
                    yy=a[1]+t*(b[1]-a[1])
                    if y<yy<y2:ys.add(yy)
    ys=sorted(ys);area=0
    for lo,hi in zip(ys,ys[1:]):
        if hi-lo<1e-10:continue
        ranges=sorted((max(a,x),min(b,x2)) for poly in ps for a,b in scan_intervals(poly,(hi+lo)/2) if min(b,x2)>max(a,x))
        merged=[]
        for a,b in ranges:
            if merged and a<=merged[-1][1]:merged[-1][1]=max(merged[-1][1],b)
            else:merged.append([a,b])
        area+=(hi-lo)*sum(b-a for a,b in merged)
    return area

def check_patches(r,patches,wall=None):
    if not isinstance(patches,list) or len(patches)>30:raise ValueError("Invalid thermal patches")
    for i,p in enumerate(patches):
        if not isinstance(p,dict) or not isinstance(p.get("name"),str) or len(p["name"])>100 or not all(thermal_range(p.get(k),lo,hi) for k,lo,hi in [("x",0,2000),("y",0,2000),("width",.01,2000),("height",.01,2000),("u",0,20)]):
            raise ValueError("Invalid thermal patch")
        if wall:
            if p["x"]+p["width"]>wall["length"]+1e-6 or p["y"]+p["height"]>r["h"]+1e-6:raise ValueError("Thermal patch outside wall")
        elif abs(patch_coverage(r,p)-p["width"]*p["height"])>1e-5:raise ValueError("Thermal patch outside room")
        if any(rectangle_intersection(patch_rect(p),patch_rect(q))>1e-8 for q in patches[:i]):raise ValueError("Overlapping thermal patches")

def validate_thermal_areas(m):
    zones=m.get("thermalZones",[])
    if not isinstance(zones,list) or len(zones)>30:raise ValueError("Invalid thermal reference zones")
    ids={a["id"] for a in m["rooms"]+m["components"]};zoneids=set()
    for z in zones:
        if not isinstance(z,dict) or not isinstance(z.get("id"),str) or not z["id"].startswith("ref-") or len(z["id"])<=4 or not ID.fullmatch(z["id"]) or z["id"] in ids or not isinstance(z.get("name"),str) or not z["name"].strip() or len(z["name"])>100 or z.get("kind") not in ("attic","cellar","stairwell","other") or z.get("mode") not in ("fixed","sensor","balance"):
            raise ValueError("Invalid thermal reference zone")
        if any(k not in z or (z[k] is not None and not thermal_range(z[k],lo,hi)) for k,lo,hi in [("temp",-60,70),("actual",-60,70),("outdoorH",0,100000)]):raise ValueError("Invalid thermal reference temperature or conductance")
        sensor=z.get("sensor")
        if not isinstance(sensor,str) or (sensor and (not re.fullmatch(r"sensor\.[a-z0-9_]+",sensor) or sensor.startswith("sensor.thermobuilder_"))):raise ValueError("Invalid thermal reference sensor")
        ids.add(z["id"]);zoneids.add(z["id"])
    rooms={r["id"]:r for r in m["rooms"]};geos={r["id"]:geometry(r) for r in m["rooms"]}
    for rid,r in rooms.items():
        walls=geos[rid][1]
        for key in ("ceil","floor"):
            ref=r.get(key+"Ref","")
            if ref!="" and not (ref=="outside" and m["version"]>=11) and (not isinstance(ref,str) or ref not in zoneids):raise ValueError("Missing thermal reference zone or dynamic outside requires model format 11")
            if r.get("kind","heated")!="heated" and (ref or r.get(key+"Patches")):raise ValueError("Horizontal thermal patches require heated room")
            if key+"Patches" in r:check_patches(r,r[key+"Patches"])
        for wid,p in r["walls"].items():
            if p["boundary"].startswith("ref-") and p["boundary"] not in zoneids:raise ValueError("Missing thermal reference zone")
            if "patches" not in p:continue
            wall=next((w for w in walls if w["id"]==wid),None)
            if wall is None:raise ValueError("Thermal patch missing wall")
            check_patches(r,p["patches"],wall)
            if p["patches"] and any(s.get("contact") for s in wall_sections(r,wall,rooms,geos)):raise ValueError("Thermal patches on shared wall not supported")

# Format 10 proposal, shared with the JS core. An engineering input check, not a norm certificate.
# Local model comparison, not a persisted hash. Explicit unlock must be its own transaction.
def room_review_shape(m,r,scope,rooms=None,geos=None,kontext=None):
    kontext=kontext or BerechnungsKontext(m,geos,rooms)
    geos,rooms=kontext.geometrien,kontext.raeume
    pick=lambda o,keys:{k:o[k] for k in keys.split() if k in o}
    def keyed(o,keys):return [[k,v] for k,x in sorted(o.items()) if (v:=pick(x,keys))]
    def ordered(seq):return sorted(seq,key=lambda x:json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False))
    rid=r['id'];_,walls=geos[rid];components=sorted(kontext.bauteile(r),key=lambda c:c['id']);boundaries=[]
    gruppen_material=[]
    if scope in ('thermal','thermalLegacy'):
        material={g['id']:g['material'] for g in m.get('wallGroups',[]) if 'material' in g}
        if material:
            ids={p.get('wallGroup') for p in r['walls'].values()}
            for w in walls:
                for q in kontext.abschnitte(r,w):
                    c=q.get('contact')
                    if c:ids.add(c['walls'].get(q['wall']['id'],{}).get('wallGroup'))
            gruppen_material=[[id,material[id]] for id in sorted(ids.intersection(material))]
    if uses_object_review(r) and scope in ('objects','thermal'):
        objekt_keys='id type wall offset width height sill confirmed visualDepth visualWallOffset doorMount hinge openDirection shutterVariant shutterDepth glassW glassH glassLeft glassBottom windowWings thermostatMount radiatorKind distanceConstraints groupId groupLocked groupDetached groupWidthConstraint'
        thermo_keys='id u ug uf psi uConstruction shutterThermal qn n radiatorNominalConfirmed radiatorReference badheizkoerperReferenz fanCurve hydraulic'
        def objekt(c):return dict(pick(c,objekt_keys),panes=[dict(pick(p,'left bottom width height kind'),leaf=pick(p['leaf'],'id role operation direction') if 'leaf' in p else None) for p in c['panes']] if 'panes' in c else None)
        def thermo(c):return dict(pick(c,thermo_keys),**fenster_wert_signatur(m,c),panes=[pick(p,'kind ug psi up panelPsi') for p in c['panes']] if 'panes' in c else None)
        gegen_objekte={};gegen_thermo={};kontakt_daten={}
        for w in walls:
            for abschnitt in kontext.abschnitte(r,w):
                gegner=abschnitt.get('contact')
                if not gegner:continue
                gegenwand=abschnitt['wall'];eigenschaften=gegner['walls'].get(gegenwand['id'],{})
                daten=[gegner['id'],gegner.get('temp'),pick(eigenschaften,'u boundary neighborT uConstruction patches wallGroup uProvenance uThicknessLinked uMaterialGroup')]
                kontakt_daten[json.dumps(daten,sort_keys=True,ensure_ascii=False)]=daten
                for c in kontext.bauteile(gegner,gegenwand):
                    if not heat_opening(c) or min(abschnitt['hi'],gegenwand['lo']+c['offset']+c['width'])-max(abschnitt['lo'],gegenwand['lo']+c['offset'])<=.0005 or min(abschnitt['z1'],c['sill']+c['height'])-max(abschnitt['z0'],c['sill'])<=.0005:continue
                    objekt_daten=objekt(c);objekt_daten.pop('wall',None);objekt_daten.pop('offset',None);objekt_daten['position']=[gegenwand['lo']+c['offset'],gegenwand['lo']+c['offset']+c['width']]
                    gegen_objekte[c['id']]=objekt_daten;gegen_thermo[c['id']]=thermo(c)
        if scope=='objects':return {'components':[objekt(c) for c in components],'sharedOpenings':ordered(list(gegen_objekte.values()))}
        reference_ids=sorted(set(x for x in [r.get('ceilRef'),r.get('floorRef'),*(r['walls'].get(w['id'],{}).get('boundary') for w in walls)] if x))
        zones={x['id']:x for x in m.get('thermalZones',[])}
        references=[[id,pick(({} if id in ('outside','neighbor','adiabatic','unbekannt') else rooms.get(id,zones.get(id,{}))),'temp kind zoneTempConfirmed mode')] for id in reference_ids]
        return {'references':references,'gruppenMaterial':gruppen_material,'noRadiator':r.get('review',{}).get('noRadiator') is True,'designOutside':m['outside'],'room':pick(r,'temp air ventilation ceilU ceilT ceilRef ceilConstruction ceilPatches floorU floorT floorRef floorConstruction floorPatches'),'walls':keyed(r['walls'],'u boundary neighborT uConstruction patches wallGroup uProvenance uThicknessLinked uMaterialGroup'),'sharedContacts':ordered(list(kontakt_daten.values())),'sharedOpenings':ordered(list(gegen_thermo.values())),'components':[thermo(c) for c in components]}
    for w in walls:
        out=[]
        for q in kontext.abschnitte(r,w):
            c=q.get('contact')
            if scope in ('geometry','geometryOnly','objects'):
                def physical(rr,ww):
                    result=[]
                    for x in kontext.bauteile(rr,ww):
                        if not heat_opening(x):continue
                        lo=max(q['lo'],ww['lo']+x['offset']);hi=min(q['hi'],ww['lo']+x['offset']+x['width']);z0=max(q['z0'],x['sill']);z1=min(q['z1'],x['sill']+x['height'])
                        if hi-lo>.0005 and z1-z0>.0005:result.append([x['id'],x['type'],lo,hi,z0,z1])
                    return result
                if c:
                    a=q['wall']['a'];gap=max(0,dot((a[0]-w['a'][0],a[1]-w['a'][1]),w['normal']))
                base=[q['lo'],q['hi'],q['z0'],q['z1'],[c['id'],gap,c['walls'].get(q['wall']['id'],{}).get('thickness')] if c else None]
                if scope=='geometryOnly':out.append(base)
                else:
                    base.append(ordered(physical(r,w)+(physical(c,q['wall']) if c else [])))
                    if scope=='objects':
                        other=[dict(pick(x,'id type width height sill confirmed visualDepth visualWallOffset doorMount hinge openDirection shutterVariant shutterDepth glassW glassH glassLeft glassBottom windowWings'),position=[q['wall']['lo']+x['offset'],q['wall']['lo']+x['offset']+x['width']],panes=[dict(pick(p,'left bottom width height kind'),leaf=pick(p['leaf'],'id role operation direction') if 'leaf' in p else None) for p in x['panes']] if 'panes' in x else None) for x in (kontext.bauteile(c,q['wall']) if c else []) if heat_opening(x) and any(t[0]==x['id'] for t in physical(c,q['wall']))]
                        base.append(ordered(other))
                    out.append(base)
            else:
                op,_=kontext.oeffnungen(r,w,q)
                out.append([q['lo'],q['hi'],q['z0'],q['z1'],q.get('u'),c['walls'].get(q['wall']['id'],{}).get('u') if c else None,c.get('temp') if c else None,ordered([[x['id'],x['area'],bauteil_uwert(m,x),*fenster_wert_signatur(m,x).values()] for x in op])])
        boundaries.append([w['id'],out])
    if scope=='geometryOnly':return {'room':pick(r,'points rects h kind confirmed'),'walls':keyed(r['walls'],'thickness'),'boundaries':boundaries}
    if scope in ('geometry','objects'):
        return {'room':pick(r,'points rects h kind'+(' confirmed' if scope=='geometry' else '')),'walls':keyed(r['walls'],'thickness'),'boundaries':boundaries,'components':[dict(pick(c,'id type wall offset width height sill confirmed visualDepth visualWallOffset doorMount hinge openDirection shutterVariant shutterDepth glassW glassH glassLeft glassBottom windowWings'+(' thermostatMount radiatorKind distanceConstraints groupId groupLocked groupDetached groupWidthConstraint' if scope=='objects' else '')),panes=[dict(pick(p,'left bottom width height kind'),leaf=pick(p['leaf'],'id role operation direction') if 'leaf' in p else None) for p in c['panes']] if 'panes' in c else None) for c in components]}
    reference_ids=sorted(set(x for x in [r.get('ceilRef'),r.get('floorRef'),*(r['walls'].get(w['id'],{}).get('boundary') for w in walls)] if x))
    zones={x['id']:x for x in m.get('thermalZones',[])}
    references=[[id,pick(({} if id in ('outside','neighbor','adiabatic','unbekannt') else rooms.get(id,zones.get(id,{}))),'temp kind zoneTempConfirmed mode')] for id in reference_ids]
    return {'references':references,'gruppenMaterial':gruppen_material,'noRadiator':r.get('review',{}).get('noRadiator') is True,'designOutside':m['outside'],'room':pick(r,'temp air ventilation ceilU ceilT ceilRef ceilConstruction ceilPatches floorU floorT floorRef floorConstruction floorPatches'),'walls':keyed(r['walls'],'u boundary neighborT uConstruction patches wallGroup uProvenance uThicknessLinked uMaterialGroup'),'boundaries':boundaries,'components':[dict(pick(c,'id u ug uf psi glassW glassH glassLeft glassBottom uConstruction shutterThermal qn n radiatorNominalConfirmed radiatorReference badheizkoerperReferenz fanCurve hydraulic'),**fenster_wert_signatur(m,c),panes=[pick(p,'kind ug psi up panelPsi') for p in c['panes']] if 'panes' in c else None) for c in components]}


# Explicit creation of a review lock must satisfy the same deterministic gates
# as the editor. Existing locks are not silently re-opened on unrelated writes.
def uses_object_review(r):
    return 'objects' in r.get('review',{})

def room_geometry_issues(m,r,legacy=False,geos=None,rooms=None,kontext=None):
    kontext=kontext or BerechnungsKontext(m,geos,rooms)
    geos,rooms=kontext.geometrien,kontext.raeume
    codes={'room-geometry-unconfirmed','room-geometry-invalid','shared-wall-symbolic-gap','reference-room'}
    if legacy:codes.update({'opening-geometry-unconfirmed','opening-geometry-invalid','wall-geometry-conflict'})
    issues=[i for i in room_thermal_issues(m,r,geos,rooms,kontext) if i['code'] in codes]
    if not legacy:
        for w in geos[r['id']][1]:
            if any(q.get('geometry_conflict') for q in kontext.abschnitte(r,w)):issues.append({'code':'wall-geometry-conflict','id':w['id']})
    return issues

def objekt_paar_konflikte(m,r,walls,kontext=None):
    # Same pair rules and tolerances as Core.objektPaarKonflikte.
    def valid(c):
        return c['wall'] in by_wall and finite(c.get('offset'),c.get('width'),c.get('height'),c.get('sill')) and c['width']>0 and c['height']>0
    by_wall={w['id']:w for w in walls}
    kandidaten=kontext.bauteile(r) if kontext is not None else (c for c in m['components'] if c['room']==r['id'])
    objekte=[c for c in kandidaten if valid(c)]
    probleme={}
    def add(code,c):
        probleme[(code,c['id'])]={'code':code,'id':c['id']}
    def interval(a,b,start,size):
        return min(a[start]+a[size],b[start]+b[size])-max(a[start],b[start])
    def exterior(c):
        return c['type']=='shutter' and c.get('shutterVariant')=='vorbau'
    def body(c):
        w=by_wall[c['wall']]; t,n=w['tangent'],w['normal']
        depth,center=heizkoerper_koerpermasse(c)
        near,far=center-depth/2,center+depth/2
        def at(x,d):
            return [w['a'][k]+x*t[k]-d*n[k] for k in (0,1)]
        return (t,n),[at(c['offset'],near),at(c['offset']+c['width'],near),at(c['offset']+c['width'],far),at(c['offset'],far)]
    radiatoren={c['id']:body(c) for c in objekte if c['type']=='radiator'}
    for i,a in enumerate(objekte):
        for b in objekte[i+1:]:
            z=interval(a,b,'sill','height')
            if a['wall']==b['wall'] and a['type']!='radiator' and b['type']!='radiator' and exterior(a)==exterior(b) and max(0,interval(a,b,'offset','width'))*max(0,z)>.000001:
                add('object-overlap-conflict',a);add('object-overlap-conflict',b)
            if a['type']!='radiator' or b['type']!='radiator' or z<=.001:continue
            axis_a,points_a=radiatoren[a['id']];axis_b,points_b=radiatoren[b['id']]
            def penetrates(axis):
                v=[dot(p,axis) for p in points_a];w=[dot(p,axis) for p in points_b]
                return min(max(v),max(w))-max(min(v),min(w))>.001
            if all(penetrates(axis) for axis in (*axis_a,*axis_b)):
                add('object-radiator-overlap-conflict',a);add('object-radiator-overlap-conflict',b)
    return list(probleme.values())


# Physical object placement: same world-space geometry and tolerance as the editor.
def wandkontakte(r,w,rooms,geos):
    kontakte=[]
    for other in rooms.values():
        if other["id"]==r["id"]:continue
        for a in geos[other["id"]][1]:
            if not wall_contact(r,w,other,a):continue
            lo=max(w["lo"],a["lo"]);hi=min(w["hi"],a["hi"])
            if hi-lo>.001:kontakte.append((lo,hi,other,a))
    return sorted(kontakte,key=lambda c:(c[0],c[1],c[2]["id"]))


def wandabstand(w,a):
    return max(0,dot([a["a"][k]-w["a"][k] for k in (0,1)],w["normal"]))


def physische_wanddicke(r,w,rooms,geos,kontakte):
    own=r["walls"].get(w["id"],{}).get("thickness")
    if own is not None:return own
    for _,_,other,a in kontakte(r,w):
        t=other["walls"].get(a["id"],{}).get("thickness")
        if t is not None:return t
    if any(hi-lo>=w["length"]-.02 for lo,hi,_,_ in kontakte(r,w)):
        return .15
    for other in rooms.values():
        if other["id"]==r["id"]:continue
        for a in geos[other["id"]][1]:
            if other["walls"].get(a["id"],{}).get("thickness") is not None or dot(w["normal"],a["normal"])>-.99999:continue
            d=dot([a["a"][k]-w["a"][k] for k in (0,1)],w["normal"])
            if -.001<=d<=.22 and min(a["hi"],w["hi"])-max(a["lo"],w["lo"])>=w["length"]-.02:return .15
    return .30


def wandanschluss_ueberdeckung(r,w,c,rooms,geos,kontakte,abschnitte):
    if c["type"] not in ("door","window","balcony") and not (c["type"]=="shutter" and c.get("shutterVariant") in ("aufsatz","sturz")):return 0
    zonen=[]
    for vlo,vhi,other,gegen in kontakte(r,w):
        for punkt in (gegen["a"],gegen["b"]):
            pos=dot([punkt[k]-w["a"][k] for k in (0,1)],w["tangent"])
            if pos<=.001 or pos>=w["length"]-.001 or pos+w["lo"]<vlo-.002 or pos+w["lo"]>vhi+.002:continue
            for anschluss in geos[other["id"]][1]:
                if anschluss["id"]==gegen["id"] or min(math.dist(anschluss["a"],punkt),math.dist(anschluss["b"],punkt))>.0011 or abs(dot(anschluss["tangent"],w["tangent"]))>.99999:continue
                entlang=dot(punkt,anschluss["tangent"])
                teil=next((x for x in abschnitte(other,anschluss) if x["z0"]==0 and x["lo"]-.001<=entlang<=x["hi"]+.001),None)
                kontakt=teil and teil.get("contact")
                gap=wandabstand(anschluss,teil["wall"]) if kontakt else 0
                t=gap or physische_wanddicke(other,anschluss,rooms,geos,kontakte)
                start=-t/2 if kontakt and not gap else 0
                projektion=dot(anschluss["normal"],w["tangent"])
                lo=max(0,min(w["length"],pos+min(start*projektion,(start+t)*projektion)))
                hi=max(0,min(w["length"],pos+max(start*projektion,(start+t)*projektion)))
                if hi-lo>.001:zonen.append((math.floor(lo*1000+.5)/1000,math.floor(hi*1000+.5)/1000))
    vereint=[]
    for lo,hi in sorted(zonen):
        if vereint and lo<=vereint[-1][1]+.0005:vereint[-1][1]=max(vereint[-1][1],hi)
        else:vereint.append([lo,hi])
    return sum(max(0,min(c["offset"]+c["width"],hi)-max(c["offset"],lo)) for lo,hi in vereint)


def konvexe_raumflaechen(r):
    # Non-overlapping convex pieces, following the editor's room geometry.
    if "points" not in r:
        q=lambda x: math.floor(x*1000+.5)/1000
        rects=r["rects"]
        xs=sorted({q(x) for a in rects for x in (a[0],a[0]+a[2])})
        ys=sorted({q(y) for a in rects for y in (a[1],a[1]+a[3])})
        return [[[x,y],[x2,y],[x2,y2],[x,y2]] for x,x2 in zip(xs,xs[1:]) for y,y2 in zip(ys,ys[1:]) if any(a[0]-1e-8<(x+x2)/2<a[0]+a[2]+1e-8 and a[1]-1e-8<(y+y2)/2<a[1]+a[3]+1e-8 for a in rects)]
    p=r["points"]
    sign=1 if signed_area(p)>0 else -1
    rest=list(range(len(p)));teile=[]
    def drehung(a,b,c):return cross(a,b,c)*sign
    while len(rest)>3:
        for j,k in enumerate(rest):
            i,l=rest[j-1],rest[(j+1)%len(rest)];A,B,C=p[i],p[k],p[l];t=drehung(A,B,C)
            if abs(t)<1e-9:rest.pop(j);break
            if t<=0:continue
            if any(drehung(A,B,p[x])>=-1e-9 and drehung(B,C,p[x])>=-1e-9 and drehung(C,A,p[x])>=-1e-9 for x in rest if x not in (i,k,l)):continue
            teile.append([A,B,C]);rest.pop(j);break
        else:return []
    dreieck=[p[x] for x in rest]
    if len(rest)==3 and abs(signed_area(dreieck))>1e-9:teile.append(dreieck)
    return teile


def konvexe_schnittflaeche(a,b):
    # Clip a convex polygon by the oriented edges of another convex polygon.
    p=list(a);sign=1 if signed_area(b)>0 else -1
    for v,w in edges(b):
        q=[]
        for A,B in edges(p):
            u,v2=cross(v,w,A)*sign,cross(v,w,B)*sign
            if u>=-1e-9:q.append(A)
            if (u>1e-9 and v2<-1e-9) or (u<-1e-9 and v2>1e-9):
                t=u/(u-v2);q.append([A[k]+(B[k]-A[k])*t for k in (0,1)])
        p=q
        if len(p)<3:return 0
    return abs(signed_area(p))


def heizkoerper_kollision(r,w,c,rooms,geos,kontakte,abschnitte,raumflaechen):
    if c["type"]!="radiator":return 0
    t,n=w["tangent"],w["normal"]
    depth,center=heizkoerper_koerpermasse(c)
    near,far=center-depth/2,center+depth/2
    def lokal(p):
        d=[p[k]-w["a"][k] for k in (0,1)]
        return [dot(d,t),-dot(d,n)]
    x=c["offset"];y=x+c["width"];koerper=[[x,near],[y,near],[y,far],[x,far]]
    innen=sum(konvexe_schnittflaeche(koerper,[lokal(p) for p in f]) for f in raumflaechen)
    blockiert=0
    for a in geos[r["id"]][1]:
        if a["id"]==w["id"]:continue
        ys=[lokal(a["a"])[1],lokal(a["b"])[1]]
        dicke=physische_wanddicke(r,a,rooms,geos,kontakte)
        if min(ys)-dicke/2>far+.001 or max(ys)+dicke/2<near-.001:continue
        if not any(wandabstand(a,gegen)==0 for _,_,_,gegen in kontakte(r,a)):continue
        for sec in abschnitte(r,a):
            if not sec.get("contact") or wandabstand(a,sec["wall"]) or min(sec["z1"],c["sill"]+c["height"])-max(sec["z0"],c["sill"])<=.0005:continue
            def pos(l,d):
                return [a["a"][k]+a["tangent"][k]*(l-a["lo"])+a["normal"][k]*d for k in (0,1)]
            band=[pos(sec["lo"],-dicke/2),pos(sec["hi"],-dicke/2),pos(sec["hi"],dicke/2),pos(sec["lo"],dicke/2)]
            blockiert+=konvexe_schnittflaeche(koerper,[lokal(p) for p in band])
    return max(0,c["width"]*depth-innen)+blockiert


def room_object_issues(m,r,geos=None,rooms=None,known_issues=None,kontext=None):
    kontext=kontext or BerechnungsKontext(m,geos,rooms)
    geos,rooms=kontext.geometrien,kontext.raeume
    issues=[i for i in (room_thermal_issues(m,r,geos,rooms,kontext) if known_issues is None else known_issues) if i['code'] in ('opening-geometry-unconfirmed','opening-geometry-invalid','wall-geometry-conflict')]
    walls=geos[r['id']][1]
    kontakte,abschnitte=kontext.kontakte,kontext.abschnitte
    raumflaechen=None
    def add(code,id):
        issue={"code":code,"id":id}
        if issue not in issues:issues.append(issue)
    for c in kontext.bauteile(r):
        w=next((w for w in walls if w["id"]==c["wall"]),None)
        prefix="opening" if heat_opening(c) else "object"
        if c.get("confirmed") is not True:add(prefix+"-geometry-unconfirmed",c["id"])
        if not w or not finite(c.get("offset"),c.get("width"),c.get("height"),c.get("sill")) or c["width"]<=0 or c["height"]<=0 or c["offset"]<-.001 or c["offset"]+c["width"]>w["length"]+.001 or c["sill"]<0 or c["sill"]+c["height"]>r["h"]+.001:
            add(prefix+"-geometry-invalid",c["id"]);continue
        if wandanschluss_ueberdeckung(r,w,c,rooms,geos,kontakte,abschnitte)>.001:issues.append({"code":"object-junction-conflict","id":c["id"]})
        if c["type"]=="radiator":
            if raumflaechen is None:raumflaechen=konvexe_raumflaechen(r)
            if heizkoerper_kollision(r,w,c,rooms,geos,kontakte,abschnitte,raumflaechen)>.000001:issues.append({"code":"object-radiator-conflict","id":c["id"]})
    return issues+objekt_paar_konflikte(m,r,walls,kontext)

def assert_new_room_reviews(next_model,prior=None):
    old={r['id']:r.get('review',{}) for r in (prior or {}).get('rooms',[])}
    new_thermal=[]
    # A batch approval reads one immutable candidate; build its geometry only when needed.
    rooms=None;geos=None;kontext=None
    for r in next_model['rooms']:
        review=r.get('review',{})
        previous=old.get(r['id'],{})
        geometry_new=review.get('geometry') is True and previous.get('geometry') is not True
        thermal_new=review.get('thermal') is True and previous.get('thermal') is not True
        objects_new=review.get('objects') is True and previous.get('objects') is not True
        if uses_object_review(r):
            if 'objects' not in previous and 'geometry' in previous and (review['objects'] or review['thermal']):raise ValueError('Alte Raumfreigabe zuerst ausdrücklich auf die neue Objektprüfung umstellen.')
            if objects_new and not review['geometry'] or thermal_new and (not review['geometry'] or not review['objects']):raise ValueError('Reihenfolge neuer Freigaben: Geometrie, Objekte, Thermo.')
        if (geometry_new or objects_new or thermal_new) and geos is None:
            rooms={x['id']:x for x in next_model['rooms']}
            geos={rid:geometry(x) for rid,x in rooms.items()}
            kontext=BerechnungsKontext(next_model,geos,rooms)
        if geometry_new and room_geometry_issues(next_model,r,not uses_object_review(r),geos,rooms,kontext):raise ValueError('Raumgeometrie zuerst vollständig prüfen.')
        if objects_new and room_object_issues(next_model,r,geos,rooms,kontext=kontext):raise ValueError('Objektpositionen und Maße zuerst vollständig prüfen.')
        if thermal_new:
            if room_heat_release_issues(next_model,r,geos,rooms,kontext=kontext):raise ValueError('Raumwärmedaten zuerst vollständig prüfen.')
            new_thermal.append(r['id'])
    if new_thermal:
        result=calculate(next_model,{}, {},None)
        if any(not finite(result[rid]['design_w']) for rid in new_thermal):
            raise ValueError('Raumwärmebilanz ist nicht vollständig berechenbar.')

def manuelle_nennwerte_neu_pruefen(vorher,nachher):
    return vorher.get('type')=='radiator' and nachher and nachher.get('type')=='radiator' and vorher.get('radiatorNominalConfirmed') is True and not nachher.get('radiatorReference') and not nachher.get('badheizkoerperReferenz') and any(vorher.get(feld)!=nachher.get(feld) for feld in ('width','height','radiatorKind'))


def assert_room_review_locks(next_model,prior):
    old_rooms={r['id']:r for r in prior['rooms']};new_rooms={r['id']:r for r in next_model['rooms']}
    if any(uses_object_review(r) and r['id'] in new_rooms and not uses_object_review(new_rooms[r['id']]) for r in old_rooms.values()):raise ValueError('Die dreistufige Raumprüfung kann nicht auf das alte Prüfverfahren zurückgesetzt werden.')
    neue_objekte={c['id']:c for c in next_model['components']}
    erneut_pruefen=set()
    for alt in prior['components']:
        neu=neue_objekte.get(alt['id'])
        if not uses_object_review(old_rooms.get(alt['room'],{})) or not manuelle_nennwerte_neu_pruefen(alt,neu):continue
        if neu.get('radiatorNominalConfirmed') is True:raise ValueError('Heizkörpermaße oder Bauart geändert: manuelle Nennleistung erneut bestätigen.')
        erneut_pruefen.add(alt['id'])
    locked=[r for r in old_rooms.values() if r.get('review',{}).get('geometry') or r.get('review',{}).get('thermal') or r.get('review',{}).get('objects')]
    if not locked:return
    old_geos={r['id']:geometry(r) for r in old_rooms.values()};new_geos={r['id']:geometry(r) for r in new_rooms.values()}
    alt_kontext=BerechnungsKontext(prior,old_geos,old_rooms);neu_kontext=BerechnungsKontext(next_model,new_geos,new_rooms)
    for old in locked:
        r=new_rooms.get(old['id']);review=old.get('review',{})
        if r is None or 'review' not in r:raise ValueError('Gesperrter Raum muss zuerst ausdrücklich freigegeben werden.')
        for stage in ('geometry','objects','thermal'):
            if review.get(stage) is not True:continue
            scope='geometryOnly' if stage=='geometry' and uses_object_review(old) else 'thermalLegacy' if stage=='thermal' and not uses_object_review(old) else stage
            vorher=room_review_shape(prior,old,scope,old_rooms,old_geos,alt_kontext);nachher=room_review_shape(next_model,r,scope,new_rooms,new_geos,neu_kontext)
            if scope=='thermal':
                for c in vorher.get('components',[]):
                    if c['id'] in erneut_pruefen and c.get('radiatorNominalConfirmed') is True:
                        if neue_objekte[c['id']].get('radiatorNominalConfirmed') is False:c['radiatorNominalConfirmed']=False
                        else:c.pop('radiatorNominalConfirmed',None)
            if vorher!=nachher:raise ValueError('Gesperrte Raumplanung zuerst ausdrücklich freigeben.')


def room_release_issues(m,r,geos=None,rooms=None,known_issues=None,kontext=None):
    kontext=kontext or BerechnungsKontext(m,geos,rooms)
    geos,rooms=kontext.geometrien,kontext.raeume
    # Copy the result: the release checks append object and radiator issues.
    issues=list(room_thermal_issues(m,r,geos,rooms,kontext) if known_issues is None else known_issues)
    if uses_object_review(r):
        for issue in room_object_issues(m,r,geos,rooms,issues,kontext):
            if issue not in issues:issues.append(issue)
    radiators=[c for c in kontext.bauteile(r) if c['type']=='radiator']
    issues.extend(heizkoerper_pruefpunkte(r,radiators))
    return sorted(issues,key=lambda x:(x['code'],x['id']))

def heizkoerper_pruefpunkte(r, radiators):
    issues=[]
    no_radiator=r.get('review',{}).get('noRadiator') is True
    if not radiators and not no_radiator:issues.append({'code':'radiator-plan-unconfirmed','id':r['id']})
    if radiators and no_radiator:issues.append({'code':'radiator-plan-conflict','id':r['id']})
    for c in radiators:
        if not heizkoerper_nennwerte_freigegeben(c):issues.append({'code':'radiator-nominal-unconfirmed','id':c['id']})
    return issues

def ist_heizkoerper_pruefpunkt(issue):
    return issue['code'] in ('radiator-plan-unconfirmed','radiator-plan-conflict','radiator-nominal-unconfirmed')


def room_heat_release_issues(m,r,geos=None,rooms=None,known_issues=None,kontext=None):
    return [i for i in room_release_issues(m,r,geos,rooms,known_issues,kontext) if not ist_heizkoerper_pruefpunkt(i)]


def room_release_status(m,r,geos=None,rooms=None,known_physics=None,kontext=None):
    review=r.get('review',{})
    geometry=review.get('geometry') is True
    objects=review.get('objects')
    thermal=review.get('thermal') is True
    issues=room_release_issues(m,r,geos,rooms,known_physics,kontext)
    heat_issues=[i for i in issues if not ist_heizkoerper_pruefpunkt(i)]
    emitter_issues=[i for i in issues if ist_heizkoerper_pruefpunkt(i)]
    released=m['version']>=10 and r.get('kind','heated')=='heated' and geometry and thermal and (not uses_object_review(r) or objects is True) and not heat_issues
    return dict(geometry=geometry,objects=objects,thermal=thermal,issues=issues,heatIssues=heat_issues,emitterIssues=emitter_issues,emitterReady=not emitter_issues,released=released,fullyReleased=released and not emitter_issues)

def wand_grenzart(modell,raum,wand,kontext):
    """Same conservative wall classification as JS wandGrenzVorschlag."""
    abschnitte=kontext.abschnitte(raum,wand)
    kontakte=[a for a in abschnitte if a.get('contact')]
    if any(a.get('geometry_conflict') for a in kontakte):return 'review'
    if kontakte:
        if len(kontakte)!=len(abschnitte) or any(special(a['contact']) for a in kontakte):return 'review'
        return 'inside'
    p=raum['walls'].get(wand['id'],{})
    normal,tangente=wand['normal'],wand['tangent']
    for gegner in kontext.raeume.values():
        if gegner['id']==raum['id']:continue
        for gegenwand in kontext.geometrien[gegner['id']][1]:
            if dot(gegenwand['normal'],normal)>-math.cos(math.pi/90):continue
            punkte=[tuple(a-b for a,b in zip(punkt,wand['a'])) for punkt in (gegenwand['a'],gegenwand['b'])]
            laengen=[dot(punkt,tangente) for punkt in punkte]
            abstaende=[dot(punkt,normal) for punkt in punkte]
            anfang=max(0,min(laengen));ende=min(wand['length'],max(laengen))
            if ende-anfang<=.02 or laengen[1]==laengen[0]:continue
            anteil=((anfang+ende)/2-laengen[0])/(laengen[1]-laengen[0])
            abstand=abstaende[0]+(abstaende[1]-abstaende[0])*anteil
            andere_dicke=gegner['walls'].get(gegenwand['id'],{}).get('thickness')
            grenze=max(.30,p.get('thickness') or 0,andere_dicke or 0)+.065
            if -.001<=abstand<=grenze:return 'review'
    # JS nearWall also catches a seam very close to the legacy full-wall tolerance.
    for gegner in kontext.raeume.values():
        if gegner['id']==raum['id']:continue
        for gegenwand in kontext.geometrien[gegner['id']][1]:
            if wall_contact(raum,wand,gegner,gegenwand,True) and min(wand['hi'],gegenwand['hi'])-max(wand['lo'],gegenwand['lo'])>=wand['length']-.02:return 'review'
    grenze=p.get('boundary')
    if grenze in ('unbekannt','adiabatic'):return 'review'
    if grenze=='neighbor':return 'neighbor'
    if grenze and grenze!='outside':return 'review' if grenze in kontext.raeume else 'neighbor'
    return 'outside'


def wand_material_grenze_gueltig(modell,raum,wand,kontext):
    p=raum['walls'].get(wand['id'],{})
    if not p.get('uMaterialGroup'):return True
    art=wand_grenzart(modell,raum,wand,kontext)
    k=p.get('uConstruction',{})
    return art==p['uMaterialGroup'] and art!='review' and k.get('ri')==.13 and k.get('re')==(.04 if art=='outside' else .13)


def wand_material_dicke_gueltig(raum,wand,kontext):
    def gueltig(r,w):
        p=r["walls"].get(w["id"],{})
        if p.get("uThicknessLinked") is not True:return True
        dicke=physische_wanddicke(r,w,kontext.raeume,kontext.geometrien,kontext.kontakte)
        layers=p.get("uConstruction",{}).get("layers",[])
        cm=layers[0].get("cm") if layers else None
        return finite(dicke,cm) and abs(dicke-cm/100)<=.0005+1e-8
    return gueltig(raum,wand) and all(gueltig(r,w) for _,_,r,w in kontext.kontakte(raum,wand))


def wand_dicken_vorlage_gueltig(modell,raum,wand,kontext):
    aktuelle_id=raum['walls'].get(wand['id'],{}).get('wallGroup')
    muster=r'wg-standard-dicke-(inside|outside|neighbor)-([0-9]+)'
    if not aktuelle_id or not re.fullmatch(muster,aktuelle_id):return True
    art=wand_grenzart(modell,raum,wand,kontext)
    if art=='review':return False
    offen=[(raum,wand)];gesehen=set();dicken=[]
    while offen:
        seite,segment=offen.pop()
        schluessel=(seite['id'],segment['id'])
        if schluessel in gesehen:continue
        gesehen.add(schluessel)
        if wand_grenzart(modell,seite,segment,kontext)!=art:return False
        dicke=seite['walls'].get(segment['id'],{}).get('thickness')
        if finite(dicke):dicken.append(dicke*1000)
        offen.extend((andere,gegenwand) for _,_,andere,gegenwand in kontext.kontakte(seite,segment))
    if not dicken or max(dicken)-min(dicken)>1+1e-8:return False
    passend=[]
    for gruppe in modell.get('wallGroups',[]):
        treffer=re.fullmatch(muster,gruppe['id'])
        if treffer and treffer.group(1)==art and all(abs(d-int(treffer.group(2)))<=1+1e-8 for d in dicken):passend.append(gruppe['id'])
    return len(passend)==1 and passend[0]==aktuelle_id


def room_thermal_issues(m,r,geos=None,rooms=None,kontext=None):
    kontext=kontext or BerechnungsKontext(m,geos,rooms)
    geos,rooms=kontext.geometrien,kontext.raeume
    zones={x['id']:x for x in m.get('thermalZones',[])}
    issues=set();add=lambda code,id:issues.add((code,id))
    positive=lambda x:finite(x) and x>0
    area,walls=geos[r['id']];rid=r['id']
    if special(r):add('reference-room',rid)
    if r.get('confirmed') is not True:add('room-geometry-unconfirmed',rid)
    if not positive(area) or not positive(r.get('h')) or any(x['id']!=rid and any(polygon_overlap(a,b) for a in polygons(r) for b in polygons(x)) for x in rooms.values()):add('room-geometry-invalid',rid)
    if not finite(r.get('temp')):add('design-temperature-missing',rid)
    if not finite(m.get('outside')):add('outdoor-design-temperature-missing',rid)
    def reference(id,key):
        if id in zones:
            z=zones[id]
            if z['mode']=='balance':add('balanced-reference-needs-full-model',key)
            elif not finite(z.get('temp')):add('reference-temperature-missing',key)
        elif id in rooms:
            x=rooms[id]
            if not finite(x.get('temp')) or special(x) and x.get('zoneTempConfirmed') is not True:add('reference-temperature-missing',key)
        else:add('boundary-invalid',key)
    def opening(c,w,owner):
        if c.get('confirmed') is not True:add('opening-geometry-unconfirmed',c['id'])
        if not w or c['offset']<-.001 or c['offset']+c['width']>w['length']+.001 or c['sill']<0 or c['sill']+c['height']>owner['h']+.001:add('opening-geometry-invalid',c['id'])
        try:
            modus=fenster_wert_methode(m)
            if c["type"] in ("window","balcony"):
                if not fenster_waermestatus(c,modus)["freigabefaehig"]:add('opening-u-missing',c['id'])
            elif not positive(uw(c)):add('opening-u-missing',c['id'])
        except (ValueError,TypeError,KeyError,ZeroDivisionError):add('opening-u-missing',c['id'])
    for c in kontext.bauteile(r):
        if heat_opening(c):opening(c,next((w for w in walls if w['id']==c['wall']),None),r)
    for w in walls:
        wid=w['id'];p=r['walls'].get(wid)
        if p is None:add('wall-input-missing',wid)
        if not wand_material_grenze_gueltig(m,r,w,kontext):add('wall-material-boundary-conflict',wid)
        if not wand_material_dicke_gueltig(r,w,kontext):add('wall-material-thickness-conflict',wid)
        if not wand_dicken_vorlage_gueltig(m,r,w,kontext):add('wall-thickness-template-conflict',wid)
        sections=kontext.abschnitte(r,w)
        openings=[c for c in kontext.bauteile(r,w) if heat_opening(c)]
        if p is not None and not any(q.get('contact') for q in sections):
            try:
                patches=p.get('patches',[]);check_patches(r,patches,w)
                holes=[(c['offset'],c['sill'],c['width'],c['height']) for c in openings]
                net=w['length']*r['h']-sum(c['width']*c['height'] for c in openings)
                parts=[max(0,patch['width']*patch['height']-sum(rectangle_intersection(patch_rect(patch),h) for h in holes)) for patch in patches]
                if p.get('boundary')!='adiabatic' and ((net-sum(parts)>1e-8 and not positive(p.get('u'))) or any(a>1e-8 and not positive(patch.get('u')) for a,patch in zip(parts,patches))):add('wall-u-missing',wid)
            except (ValueError,TypeError,KeyError):add('wall-geometry-conflict',wid)
        elif any(not positive(x.get('u')) for x in (p or {}).get('patches',[])):add('wall-u-missing',wid)
        for q in sections:
            c=q.get('contact');op,conflict=kontext.oeffnungen(r,w,q)
            net=(q['hi']-q['lo'])*(q['z1']-q['z0'])-sum(x['area'] for x in op)
            if q.get('conflict') or conflict or net<-.001:add('wall-conflict',wid)
            geom,geom_conflict=kontext.oeffnungen(r,w,q,True)
            if q.get('geometry_conflict') or geom_conflict or (q['hi']-q['lo'])*(q['z1']-q['z0'])-sum(x['area'] for x in geom)<-.001:add('wall-geometry-conflict',wid)
            if c:
                remote=c['walls'].get(q['wall']['id'],{})
                if net>1e-8 and (not positive(p.get('u') if p else None) or not positive(remote.get('u'))):add('shared-wall-u-missing',wid)
                if (p or {}).get('patches') or remote.get('patches'):add('shared-wall-patches-unsupported',wid)
                a=q['wall']['a'];gap=abs(dot((a[0]-w['a'][0],a[1]-w['a'][1]),w['normal']))
                if gap<.001 and ((p or {}).get('thickness') is not None or remote.get('thickness') is not None):add('shared-wall-symbolic-gap',wid)
                if not finite(c.get('temp')) or special(c) and c.get('zoneTempConfirmed') is not True:add('reference-temperature-missing',wid)
                for x in op:
                    if x['room']!=rid:opening(x,q['wall'],c)
            elif p:
                if any(s.get('contact') for s in sections) and net>1e-8 and p['boundary']!='adiabatic' and not positive(p.get('u')):add('wall-u-missing',wid)
                if p['boundary']=='neighbor':
                    if not finite(p.get('neighborT')):add('reference-temperature-missing',wid)
                elif p['boundary']=='unbekannt':add('boundary-invalid',wid)
                elif p['boundary'] not in ('outside','adiabatic'):reference(p['boundary'],wid)
    for k in ('ceil','floor'):
        try:
            patches=r.get(k+'Patches',[]);check_patches(r,patches)
            residual=area-sum(x['width']*x['height'] for x in patches)
            if (residual>1e-8 and not positive(r.get(k+'U'))) or any(not positive(x.get('u')) for x in patches):add('surface-u-missing',k)
        except (ValueError,TypeError,KeyError):add('surface-geometry-conflict',k)
        if r.get(k+'Ref')=='outside':
            if m['version']<11:add('boundary-invalid',k)
        elif r.get(k+'Ref'):reference(r[k+'Ref'],k)
        elif not finite(r.get(k+'T')):add('reference-temperature-missing',k)
    try:
        validate_ventilation(r);p=r.get('ventilation',{}).get('design')
        if not positive(p['infiltration']+p['window']+p['mechanicalFlow'] if p is not None else r.get('air')):add('ventilation-missing',rid)
    except (ValueError,TypeError,KeyError):add('ventilation-invalid',rid)
    return [dict(code=code,id=id) for code,id in sorted(issues)]

def calculate(m,temps,thermostats,outside):
    kontext=BerechnungsKontext(m)
    geos,rooms=kontext.geometrien,kontext.raeume
    temps={**temps,**{r["id"]:r["actual"] for r in rooms.values() if special(r) and not r.get("sensor")}}
    zones={z["id"]:z for z in m.get("thermalZones",[])}
    def one(r,ts,ext,refs,links=None,design=False):
        rid=r["id"];T=ts.get(rid);area,walls=geos[rid];details={}
        def heat(a,u,t,zone=None,invalid=False):
            q=0.0 if not invalid and finite(a) and 0<=a<=1e-8 else a*u*(T-t) if not invalid and finite(a,u,T,t) else None
            if links is not None and zone in links and not (q==0 and a<=1e-8):
                if q is None:links[zone][2]=True
                else:
                    links[zone][0]+=a*u
                    links[zone][1]+=a*u*T
            return q
        def heat_parts(key,net,u,ref,zone,patches,holes,invalid=False):
            if not patches:
                details[key]=heat(net,u,ref,zone,invalid);return
            parts=[max(0,p["width"]*p["height"]-sum(rectangle_intersection(patch_rect(p),h) for h in holes)) for p in patches]
            residual=net-sum(parts);invalid=invalid or residual< -1e-6
            details[key]=heat(max(0,residual),u,ref,zone,invalid)
            for i,(p,a) in enumerate(zip(patches,parts)):details[(key[0],key[1]+"-patch-"+str(i))]=heat(a,p["u"],ref,zone,invalid)
        for w in walls:
            adjacent=None
            for other in m["rooms"]:
                if other["id"]==rid:continue
                if any(wall_contact(r,w,other,a,legacy=True) and min(a["hi"],w["hi"])-max(a["lo"],w["lo"])>=w["length"]-.02 for a in geos[other["id"]][1]):
                    adjacent=other["id"];break
            defaults={g["id"]:g["u"] for g in m.get("wallGroups",[])}
            inside=defaults.get("wg-standard-innen",1);outside=defaults.get("wg-standard-aussen",.76);neighbor=defaults.get("wg-standard-nachbar",.76)
            if defaults.get("wg-standard-dicke-offen")==0:inside=outside=neighbor=0
            wall_data=r["walls"].get(w["id"],{})
            props={"u":inside if adjacent else neighbor if wall_data.get("boundary") not in (None,"outside") else outside,"boundary":adjacent or "outside","neighborT":20}|wall_data
            b=props["boundary"]
            # Fixed symbolic boundaries take precedence over identically named
            # room IDs. Only an automatically detected physical neighbour may
            # use one of these IDs as a room reference.
            raum_grenze=(adjacent if "boundary" not in wall_data else b if b not in ("outside","neighbor","adiabatic","unbekannt") and b in rooms else None)
            zone=b if raum_grenze is None and b in zones else None
            ref=ts.get(raum_grenze) if raum_grenze is not None else ext if b=="outside" else T if b=="adiabatic" else None if b=="unbekannt" else refs.get(zone) if zone else props["neighborT"]
            cs=[c for c in kontext.bauteile(r,w) if heat_opening(c)]
            bad=any(c["offset"]<-.001 or c["offset"]+c["width"]>w["length"]+.001 or c["sill"]<0 or c["sill"]+c["height"]>r["h"]+.001 for c in cs)
            for i,a in enumerate(cs):
                for c in cs[i+1:]:
                    if min(a["offset"]+a["width"],c["offset"]+c["width"])-max(a["offset"],c["offset"])>.001 and min(a["sill"]+a["height"],c["sill"]+c["height"])-max(a["sill"],c["sill"])>.001:bad=True
            sections=kontext.abschnitte(r,w,inside)
            if not any(s.get("contact") for s in sections):
                net=w["length"]*r["h"]-sum(c["width"]*c["height"] for c in cs)
                # Identische numerische Nulltoleranz wie Core.calc; echte Überschreitung bleibt ungültig.
                if -1e-8<=net<0:net=0.0
                bad=bad or net<0
                patches=r["walls"].get(w["id"],{}).get("patches",[])
                heat_parts(("wall",w["id"]),net,props["u"],ref,zone,patches,[(c["offset"],c["sill"],c["width"],c["height"]) for c in cs],bad)
                for c in cs:details[("opening",c["id"])]=heat(c["width"]*c["height"],bauteil_uwert(m,c),ref,zone,bad)
            else:
                for i,s in enumerate(sections):
                    openings,conflict=kontext.oeffnungen(r,w,s)
                    contact=s.get("contact")
                    is_automatic=(w["id"] not in r["walls"] and any(x.get("contact",{}).get("id")==b for x in sections))
                    u=s["u"] if contact else outside if is_automatic else props["u"]
                    target=ts.get(contact["id"]) if contact else ext if is_automatic else ref
                    net=(s["hi"]-s["lo"])*(s["z1"]-s["z0"])-sum(c["area"] for c in openings)
                    mixed=bool(r["walls"].get(w["id"],{}).get("patches")) or bool(contact and contact["walls"].get(s["wall"]["id"],{}).get("patches"))
                    invalid=bad or s.get("conflict",False) or conflict or net<-.001 or mixed
                    target_zone=zone if not contact else None
                    suffix="@"+str(i) if len(sections)>1 else ""
                    details[("wall",w["id"]+suffix)]=heat(max(0,net),u,target,target_zone,invalid)
                    for c in openings:details[("opening",c["id"]+suffix+"@"+w["id"])]=heat(c["area"],bauteil_uwert(m,c),target,target_zone,invalid)
        if not special(r):
            for key in ("ceil","floor"):
                zuordnung=r.get(key+"Ref") or None
                aussenluft=zuordnung=="outside" and m["version"]>=11
                zone=None if aussenluft else zuordnung
                ref=ext if aussenluft else refs.get(zone) if zone else r[key+"T"]
                heat_parts(("surface",key),area,r[key+"U"],ref,zone,r.get(key+"Patches",[]),[])
            details.update({("air",key):q for key,q in ventilation_details(r,area*r["h"],T,ext,design).items()})
        total=sum(details.values()) if finite(*details.values()) else None
        return total,details
    def komponenten_werte(details):
        # Preserve ordinary API keys. Only previously ambiguous names need a
        # qualified representation (JSON array, impossible as an imported ID).
        anzahl={}
        for _,id in details:anzahl[id]=anzahl.get(id,0)+1
        return {(id if anzahl[id]==1 else json.dumps([art,id],ensure_ascii=False,separators=(",",":"))):round(q,2) if q is not None else None for (art,id),q in details.items()}
    def reference_temps(ts,ext,design):
        refs={};links={}
        for zid,z in zones.items():
            if z["mode"]=="balance":
                refs[zid]=0;h=z["outdoorH"]
                invalid=not thermal_range(h,0,100000)
                h=h if not invalid else 0
                links[zid]=[h,h*ext if h>0 and finite(ext) else 0,invalid or (h>0 and not finite(ext))]
            elif design:refs[zid]=z["temp"]
            elif z["mode"]=="sensor":refs[zid]=ts.get(zid) if z["sensor"] and thermal_range(ts.get(zid),-60,70) else None
            else:refs[zid]=z["actual"]
        if links:
            for r in rooms.values():one(r,ts,ext,refs,links,design)
            for zid,(h,s,bad) in links.items():refs[zid]=s/h if not bad and h>0 and thermal_range(s/h,-80,80) else None
        return refs
    setpoints={r["id"]:r["temp"] for r in m["rooms"]}
    current_refs=reference_temps(temps,outside,False);design_refs=reference_temps(setpoints,m["outside"],True)
    result={}
    for rid,r in rooms.items():
        current,details=one(r,temps,outside,current_refs);design,_=one(r,setpoints,m["outside"],design_refs,design=True)
        rad_values=[radiator_power(c,m["flow"],m["return"],temps[rid]) for c in kontext.bauteile(r) if c["type"]=="radiator"] if not special(r) and finite(temps.get(rid)) else None
        rad_power=sum(rad_values) if rad_values is not None and all(finite(q) for q in rad_values) else None
        result[rid]={"radiator_power_w":round(rad_power,2) if rad_power is not None else None,"name":r["name"],"reference_zone":special(r),"load":max(0,current) if current is not None and not special(r) else None,"net_w":current,"design_w":max(0,design) if design is not None and not special(r) else None,"design_net_w":design if design is not None and not special(r) else None,"room_temperature":temps.get(rid) if finite(temps.get(rid)) else None,"thermostat_temperature":thermostats.get(rid) if finite(thermostats.get(rid)) else None,"outdoor_temperature":outside if finite(outside) else None,"area_m2":geos[rid][0],"confirmed":bool(r.get("confirmed")),"components_w":komponenten_werte(details)}
    if m.get("geometryOnly") is True and m["version"]<10:
        for row in result.values():
            for k in ("radiator_power_w","load","net_w","design_w","design_net_w"):row[k]=None
            row["components_w"]={k:None for k in row["components_w"]}
    elif m["version"]>=10:
        for rid,row in result.items():
            r=rooms[rid];physics_issues=room_thermal_issues(m,r,geos,rooms,kontext);freigabe=room_release_status(m,r,geos,rooms,physics_issues,kontext);issues=freigabe["issues"];released=freigabe["released"]
            row["thermalReview"]={"released":released,"fullyReleased":freigabe["fullyReleased"],"emitterReady":freigabe["emitterReady"],"issues":issues,"preliminaryLoad":round(row["design_w"],2) if not physics_issues and row["design_w"] is not None else None}
            if not released:
                for k in ("radiator_power_w","load","net_w","design_w","design_net_w"):row[k]=None
                row["components_w"]={k:None for k in row["components_w"]}
            elif not freigabe["emitterReady"]:row["radiator_power_w"]=None
    loads=[r["load"] for r in result.values() if not r["reference_zone"]];designs=[r["design_w"] for r in result.values() if not r["reference_zone"]]
    result["__total__"]={"name":"Gesamt","load":round(sum(loads),2) if (bool(loads) if m["version"]>=10 else m.get("geometryOnly") is not True) and finite(*loads) else None,"design_w":round(sum(designs),2) if (bool(designs) if m["version"]>=10 else m.get("geometryOnly") is not True) and finite(*designs) else None}
    # Signed building energy balance is distinct from the sum of nonnegative room heating demands.
    net_values=[raum["net_w"] for raum in result.values() if raum.get("reference_zone") is False]
    design_net_values=[raum["design_net_w"] for raum in result.values() if raum.get("reference_zone") is False]
    result["__total__"]["net_w"]=round(sum(net_values),2) if net_values and finite(*net_values) else None
    result["__total__"]["design_net_w"]=round(sum(design_net_values),2) if design_net_values and finite(*design_net_values) else None
    # Keep full calculation precision through the release checks and building
    # totals. Rounding is part of the room-output API, never a new heat input.
    for rid in rooms:
        for feld in ("load","net_w","design_w","design_net_w"):
            wert=result[rid][feld]
            if wert is not None:result[rid][feld]=round(wert,2)
    return result
