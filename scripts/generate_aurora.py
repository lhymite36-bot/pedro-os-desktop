
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, gaussian_filter1d

W, H = 2560, 1440
ROOT = "/workspace/pedro-os-desktop/public/assets"
x = np.linspace(0, 1, W, dtype=np.float32)[None, :]
y = np.linspace(0, 1, H, dtype=np.float32)[:, None]

def noise1d(n, sigma, rng):
    a = gaussian_filter1d(rng.standard_normal(n).astype(np.float32), sigma, mode="wrap")
    return a / (a.std() + 1e-6)

def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)

def blur(a, s):
    k = 4
    small = Image.fromarray(a.astype(np.float32), mode="F").resize((W // k, H // k), Image.Resampling.BILINEAR)
    b = gaussian_filter(np.asarray(small), s / k)
    return np.asarray(Image.fromarray(b.astype(np.float32), mode="F").resize((W, H), Image.Resampling.BICUBIC), dtype=np.float32).clip(0)

def col(c):
    return np.array(c, dtype=np.float32) / 255

def curve(points, u):
    from scipy.interpolate import PchipInterpolator
    p = np.asarray(points, dtype=np.float32)
    grid = np.linspace(-0.2, 1.2, 2801, dtype=np.float32)
    f = PchipInterpolator(p[:, 0], p[:, 1])
    vals = f(np.clip(grid, p[0, 0], p[-1, 0])).astype(np.float32)
    return np.interp(u, grid, vals).astype(np.float32)

def veil(rng, lower, upper, x0, x1, lean=0.0, bend=0.0, brightness=None):
    # Slightly curved rays, wrapping extended coordinates.
    v = y - 0.5
    u = x + lean * v + bend * v * v + 0.008 * np.sin(y * 9 + x * 5)
    uc = np.mod(u, 1)
    idx = (uc * (W - 1)).astype(np.int32)

    lo = curve([(a, b) for a, b, c in lower], u) if len(lower[0]) == 3 else curve(lower, u)
    hi = curve(upper, u)
    thickness = np.maximum(lo - hi, 0.06)
    s = (lo - y) / thickness

    # Soft upper fade and a luminous, softly folded lower edge.
    shape = np.where(
        s >= 0,
        np.clip(1 - s, 0, 1) ** 1.65 * (0.72 + 0.28 * np.exp(-((s - 0.12) / 0.25) ** 2)),
        np.exp(-((lo - y) / 0.022) ** 2),
    )

    broad = noise1d(W, 145, rng)
    mid = noise1d(W, 42, rng)
    fine = noise1d(W, 14, rng)
    hair = noise1d(W, 6, rng)

    cluster = np.clip(0.66 + 0.28 * broad[idx], 0.16, 1.3)
    rays = 0.60 + 0.20 * np.tanh(mid[idx]) + 0.15 * np.tanh(fine[idx]) + 0.06 * np.tanh(hair[idx])
    rays = np.clip(rays, 0.12, 1.2)

    env = smooth((u - x0) / 0.075) * smooth((x1 - u) / 0.085)
    extra = 1.0
    if brightness is not None:
        extra = curve(brightness, u)
    return (shape * cluster * rays * env * extra).astype(np.float32)

def make(name, left, left2, right, right2, center, seed):
    rng = np.random.default_rng(seed)
    light = np.zeros((H, W, 3), np.float32)

    specs = [
        # Far-left aurora sweeping down towards the left-middle
        (left, [(-.05,.39),(.06,.43),(.12,.53),(.18,.61),(.23,.66),(.29,.60)],
         [(-.05,.16),(.06,.14),(.12,.20),(.18,.31),(.23,.42),(.29,.43)],
         -.06,.30, -.10,.02, None, 1.05),
        # Bright cyan fold on the left
        (left2, [(.035,.45),(.10,.54),(.145,.64),(.19,.59),(.235,.52)],
         [(.035,.31),(.10,.23),(.145,.28),(.19,.36),(.235,.39)],
         .025,.245,-.12,.035,
         [(.025,.3),(.09,.65),(.135,1.45),(.175,.9),(.245,.25)], .88),
        # Second teal wave rising to the right
        (left, [(.19,.63),(.23,.53),(.28,.43),(.35,.38),(.43,.36),(.49,.40)],
         [(.19,.43),(.23,.28),(.28,.22),(.35,.18),(.43,.21),(.49,.30)],
         .185,.50,.10,.0,
         [(.185,.5),(.225,1.25),(.26,.55),(.33,.9),(.40,.65),(.50,.2)], .77),
        # Central teal curtain hanging from the upper sky
        (center, [(.43,.49),(.50,.43),(.56,.34),(.62,.28),(.68,.22),(.73,.20)],
         [(.43,.30),(.50,.15),(.56,.03),(.62,-.04),(.68,-.08),(.73,-.04)],
         .42,.74,.27,-.035,None,.88),
        # Main warm orange curtain on the right
        (right, [(.69,.57),(.74,.63),(.79,.66),(.84,.62),(.89,.56),(.95,.51),(1.05,.47)],
         [(.69,.39),(.74,.27),(.79,.16),(.84,.18),(.89,.08),(.95,.14),(1.05,.23)],
         .685,1.06,.025,.015,
         [(.685,.25),(.74,.45),(.80,1.3),(.85,.65),(.90,1.4),(.95,.8),(1.06,.45)], 1.12),
        # Taller warm folds
        (right2, [(.77,.61),(.815,.675),(.85,.63),(.90,.60),(.935,.54)],
         [(.77,.43),(.815,.20),(.85,.38),(.90,.13),(.935,.34)],
         .765,.94,-.025,.02,None,.65),
        # Faint lower ribbons near the horizon
        (left, [(-.03,.73),(.12,.75),(.28,.74),(.43,.72)],
         [(-.03,.62),(.12,.66),(.28,.68),(.43,.67)],
         -.04,.44,.08,0,None,.28),
        (left, [(.70,.79),(.82,.76),(.94,.71),(1.04,.67)],
         [(.70,.75),(.82,.71),(.94,.65),(1.04,.62)],
         .69,1.05,0,0,None,.30),
    ]
    for c, lo, hi, x0, x1, lean, bend, br, strength in specs:
        a = veil(rng, lo, hi, x0, x1, lean, bend, br)
        glow = blur(a, 35)
        haze = blur(a, 115)
        light += strength * (a * 1.05 + glow * .48 + haze * .42)[..., None] * col(c)

    sky = np.zeros_like(light)
    sky[:] = col((3, 6, 12))
    sky += np.exp(-((y-.5)/.6)**2)[...,None] * col((2,5,9))

    mapped = 1 - np.exp(-light * 1.25)
    img = 1 - (1-sky)*(1-mapped)

    stars = np.zeros((H,W), np.float32)
    n = 850
    stars[rng.integers(0,int(H*.72),n), rng.integers(0,W,n)] = rng.uniform(.05,.32,n)
    img += gaussian_filter(stars,.8)[...,None] * 3.0 * col((190,220,235))

    xs = np.linspace(0,1,W,dtype=np.float32)
    tint_t = smooth((xs-.38)/.43)[None,:,None]
    tint = col(left)*(1-tint_t)+col(right)*tint_t

    def add_mask(r, color, softness=1.5):
        nonlocal img
        m = smooth((y-r[None,:])*H/softness + .5)[...,None]
        img = img*(1-m)+color*m

    def ridge(points, amp):
        r = curve(points, xs).copy()
        n1 = noise1d(W, 100, rng)
        n2 = noise1d(W, 30, rng)
        n3 = noise1d(W, 8, rng)
        return r + amp*(.6*n1+.28*n2+.12*n3)

    layers = [
        ([ (0,.69),(.07,.71),(.12,.695),(.20,.735),(.29,.755),(.38,.775),(.48,.79),(.57,.775),(.65,.75),(.73,.765),(.82,.725),(.90,.695),(1,.68) ], .004, col((7,17,25)), .10),
        ([ (0,.735),(.06,.72),(.13,.75),(.22,.775),(.32,.79),(.43,.815),(.52,.80),(.62,.79),(.71,.77),(.79,.75),(.87,.715),(.94,.725),(1,.70) ], .004, col((4,11,18)), .055),
        ([ (0,.775),(.10,.765),(.18,.80),(.28,.82),(.37,.845),(.50,.85),(.62,.835),(.72,.815),(.82,.785),(.91,.755),(1,.745) ], .003, col((3,7,12)), .025),
    ]
    for pts, amp, dark, mix in layers:
        add_mask(ridge(pts, amp), dark + tint*mix, 2)

    # Lake
    wy = .865
    wm = smooth((y-wy)/.018)[...,None]
    source = mapped[int(H*.36):int(H*.68)][::-1].copy()
    rh = H-int(H*wy)
    refl_im = Image.fromarray(np.uint8(np.clip(source,0,1)*255)).resize((W,rh),Image.Resampling.BICUBIC)
    ra = np.asarray(refl_im,dtype=np.float32)/255
    ra = gaussian_filter(ra, sigma=(15, 38, 0))
    refl=np.zeros_like(img)
    refl[int(H*wy):]=ra
    yy=np.clip((y-wy)/(1-wy),0,1)
    ripple=.76+.14*np.sin(y*480+np.sin(x*18)*1.8)+.10*np.sin(y*920+x*11)
    water=col((2,5,9))+refl*(.22*ripple*(1-.65*yy))[...,None]
    img=img*(1-wm)+water*wm

    # Near foreground shores
    left_bank=1.03-.27*np.clip(1-xs/.39,0,1)**1.25
    right_bank=1.03-.29*np.clip((xs-.60)/.40,0,1)**1.25
    bank=np.minimum(left_bank,right_bank)+.002*noise1d(W,45,rng)
    add_mask(bank,col((2,4,8)),3)

    img += rng.normal(0,.7/255,(H,W,1)).astype(np.float32)
    out=Image.fromarray(np.uint8(np.clip(img,0,1)*255+.5))
    out.save(f"{ROOT}/aurora-{name}.jpg","JPEG",quality=94,subsampling=0,optimize=True)

    print(name,"done")

make("default",(0,181,184),(25,220,221),(246,120,34),(255,166,72),(13,164,177),11)
make("cyan",(0,174,220),(25,210,237),(25,192,157),(65,220,190),(35,135,230),23)
make("violet",(126,91,242),(158,119,255),(231,83,157),(255,119,176),(76,119,242),37)
