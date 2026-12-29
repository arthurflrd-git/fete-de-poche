#!/usr/bin/env python3
"""Fabrique les humains réalistes de Grand Thune City : site/gtc/modeles/humains.js (maillages allégés + atlas d'images).

Sources, toutes sous licence CC0 (voir site/gtc/modeles/LICENCES.md), à télécharger dans un dossier hors du dépôt :
  --mh    base.obj, default.mhskel, default_weights.mhw et les *.target (dépôt makehuman)
  --pack  makehuman_system_assets_cc0.zip décompressé (clothes, hair, skins, eyes, eyebrows)
Usage : python -E -P tools/gtc-humains.py --mh DOSSIER --pack DOSSIER
Il faut numpy et Pillow. Rien des sources n'est exécuté : ce sont des textes et des images.
"""
import argparse, base64, heapq, io, json, math, os, struct, sys, time
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ARG = argparse.ArgumentParser(); ARG.add_argument('--mh', required=True); ARG.add_argument('--pack', required=True); A = ARG.parse_args()
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '..', 'site', 'gtc', 'modeles')

# ---------------------------------------------------------------- lecture
def lire_obj(f):
    V, VT, F, G, g = [], [], [], [], None
    for l in open(f, encoding='utf-8', errors='replace'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else None
        elif p[0] == 'f':
            c = []
            for q in p[1:]:
                s = q.split('/'); c.append((int(s[0]) - 1, int(s[1]) - 1 if len(s) > 1 and s[1] else -1))
            F.append(c); G.append(g)
    return np.array(V), np.array(VT) if VT else np.zeros((1, 2)), F, G

BV, BVT, BF, BG = lire_obj(os.path.join(A.mh, 'base.obj'))
SKEL = json.load(open(os.path.join(A.mh, 'default.mhskel'), encoding='utf-8'))
POIDS = json.load(open(os.path.join(A.mh, 'default_weights.mhw'), encoding='utf-8'))['weights']

def cible(nom):
    D = np.zeros_like(BV)
    for l in open(os.path.join(A.mh, nom + '.target'), encoding='utf-8'):
        p = l.split()
        if len(p) == 4 and not l.startswith('#'): D[int(p[0])] = [float(x) for x in p[1:]]
    return D

def forme(liste):
    V = BV.copy()
    for n, k in liste: V += k * cible(n)
    return V

# ---------------------------------------------------------------- squelette du jeu (repos) : voir persos.js
BAS, VEN, POI, COU, TET, BRG, AVG, MNG, BRD, AVD, MND, CUG, TIG, PIG, CUD, TID, PID = range(17)

def os_jeu(nom):
    s = nom.split('.')[-1] if '.' in nom else ''; n = nom.split('.')[0]; d = s == 'R'  # .L : main gauche du modèle -> z négatif
    if n.startswith(('upperarm', )): return BRD if d else BRG
    if n.startswith('lowerarm'): return AVD if d else AVG
    if n.startswith(('wrist', 'finger', 'metacarpal')): return MND if d else MNG
    if n.startswith('upperleg'): return CUD if d else CUG
    if n.startswith('lowerleg'): return TID if d else TIG
    if n.startswith(('foot', 'toe')): return PID if d else PIG
    if n in ('spine01', 'spine02', 'clavicle', 'breast', 'shoulder01'): return POI
    if n in ('spine03', 'spine04'): return VEN
    if n in ('spine05', 'root', 'pelvis'): return BAS
    if n.startswith('neck'): return COU
    return TET

W = np.zeros((len(BV), 17))
for nom, l in POIDS.items():
    b = os_jeu(nom)
    for i, w in l: W[i, b] += w
tot = W.sum(1); W[tot > 0] /= tot[tot > 0, None]; W[tot == 0, BAS] = 1

def articulation(V, nom):
    return V[SKEL['joints'][nom]].mean(0)

def mh2jeu(P):  # MakeHuman (+Z devant, +X gauche) -> jeu (+X devant, +Z droite)
    return np.stack([P[..., 2], P[..., 1], -P[..., 0]], -1)

def aligner(a, b):
    """rotation la plus courte amenant le vecteur a sur b"""
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a.dot(b)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)

# Ce qui ne doit pas changer d'un corps à l'autre : la peau du corps à habiller (pieds à 0, tête dans la boîte du crâne du jeu).
def ajustement(V):
    """rend pour les 17 os du jeu la transformation (M, t) telle que p_jeu = M p + t, p déjà dans les axes du jeu"""
    J = lambda n: mh2jeu(articulation(V, n + '____head'))
    hanche = J('upperleg01.L'); genou = J('lowerleg01.L'); chev = J('foot.L'); epaule = J('upperarm01.L'); coude = J('lowerarm01.L'); poignet = J('wrist.L'); doigt = J('finger3-3.L')
    T = [None] * 17
    corps = V[np.unique([c[0] for f, g in zip(BF, BG) if g == 'body' for c in f])]
    sol = corps[:, 1].min()
    k = (9.1 - 0.95) / (hanche[1] - chev[1])  # échelle générale : longueur des jambes
    # tronc : hauteur remise en correspondance par morceaux, épaisseur et largeur à l'échelle
    ys = [chev[1], hanche[1], J('spine05')[1], J('spine03')[1], J('spine02')[1], J('neck01')[1], J('head')[1]]
    yj = [0.95, 9.1, 9.55, 10.8, 12.35, 14.72, 15.42]
    for i in range(1, len(ys)):
        if ys[i] <= ys[i - 1]: ys[i] = ys[i - 1] + 0.01
    kz_ep = 1.62 / abs(epaule[2])
    x0 = np.mean([J('spine02')[0], J('spine03')[0], J('spine05')[0]])

    def tronc(P, kz):
        y = P[:, 1]; out = np.interp(y, ys, yj)
        out = np.where(y > ys[-1], yj[-1] + (y - ys[-1]) * k, out); out = np.where(y < ys[0], yj[0] + (y - ys[0]) * k, out)
        return np.stack([(P[:, 0] - x0) * k * 0.98 + 0.05, out, P[:, 2] * kz], 1)

    kzb = 0.88 / abs(hanche[2])
    def kz_tronc(y):  # de la largeur des hanches à celle des épaules
        u = np.clip((y - ys[1]) / (ys[4] - ys[1]), 0, 1); return kzb + (kz_ep - kzb) * u

    def T_tronc(P):
        r = tronc(P, 1.0); r[:, 2] = P[:, 2] * kz_tronc(P[:, 1]); return r
    for b in (BAS, VEN, POI, COU): T[b] = T_tronc

    def segment(a, b, A2, B2, rad):
        d = b - a; L = np.linalg.norm(d); d = d / L; R = aligner(d, B2 - A2); sL = np.linalg.norm(B2 - A2) / L
        S = rad * np.eye(3) + (sL - rad) * np.outer(d, d)
        M = R @ S
        return lambda P, M=M, a=a, A2=A2: (P - a) @ M.T + A2
    for d, sg in ((False, -1.0), (True, 1.0)):
        m = np.array([1, 1, -1.0 if d else 1.0])  # côté droit : miroir des articulations gauches
        h, g, c, e, co, po, dg = [q * m for q in (hanche, genou, chev, epaule, coude, poignet, doigt)]
        br, av, mn, cu, ti, pi = (BRD, AVD, MND, CUD, TID, PID) if d else (BRG, AVG, MNG, CUG, TIG, PIG)
        z = sg * 1.78; zj = sg * 0.88
        T[br] = segment(e, co, np.array([0, 13.75, z]), np.array([0, 10.95, z]), k)
        T[av] = segment(co, po, np.array([0, 10.95, z]), np.array([0, 8.45, z]), k)
        T[mn] = segment(po, dg, np.array([0.02, 8.45, z]), np.array([0.05, 8.45 - np.linalg.norm(dg - po) * k, z]), k)
        T[cu] = segment(h, g, np.array([0, 9.1, zj]), np.array([0, 4.95, zj]), k)
        T[ti] = segment(g, c, np.array([0, 4.95, zj]), np.array([0, 0.95, zj]), k)
        T[pi] = (lambda P, c=c, zj=zj, k=k, sol=sol: np.stack([(P[:, 0] - c[0]) * k, (P[:, 1] - sol) * (0.95 / (c[1] - sol)), (P[:, 2] - c[2]) * k + zj], 1))
    # tête : remise dans la boîte du crâne du jeu (les chapeaux et lunettes du jeu s'y posent)
    wt = W[:, TET]; tete = mh2jeu(V[(wt > 0.9) & np.isin(np.arange(len(V)), np.unique([c[0] for f, g in zip(BF, BG) if g == 'body' for c in f]))])
    oeil = J('eye.L'); haut = tete[:, 1].max()
    bas = tete[(tete[:, 0] > np.percentile(tete[:, 0], 75)) & (np.abs(tete[:, 2]) < 0.25)][:, 1].min()
    kt = 2.72 / (haut - bas); xar = tete[:, 0].min()
    def T_tete(P):
        return np.stack([(P[:, 0] - xar) * kt - 1.07, (P[:, 1] - haut) * kt + 18.02, P[:, 2] * kt * 1.0], 1)
    T[TET] = T_tete
    return T

def placer(P_mh, Wv, T):
    """P_mh : positions MakeHuman ; Wv : poids (n, 17). Rend les positions du jeu."""
    P = mh2jeu(P_mh); out = np.zeros_like(P); s = np.zeros(len(P))
    for b in range(17):
        sel = Wv[:, b] > 1e-4
        if not sel.any(): continue
        out[sel] += Wv[sel, b, None] * T[b](P[sel]); s[sel] += Wv[sel, b]
    return out / s[:, None]

def deux(Wv):
    i = np.argsort(-Wv, 1)[:, :2]; w = np.take_along_axis(Wv, i, 1); k = w[:, 1] / np.maximum(w.sum(1), 1e-9)
    return i[:, 0], i[:, 1], k

# ---------------------------------------------------------------- maillages
class M:
    """maillage en triangles : p (n,3) jeu, W (n,17), uv (n,2) dans l'atlas, col (n,2) teinte et barbe, ao (n)"""
    def __init__(s, p, Wv, uv, tri, teinte, barbe=None, ao=None):
        s.p, s.W, s.uv, s.t = np.asarray(p, float), np.asarray(Wv, float), np.asarray(uv, float), np.asarray(tri, int).reshape(-1, 3)
        n = len(s.p); s.te = np.full(n, teinte) if np.isscalar(teinte) else np.asarray(teinte)
        s.ba = np.zeros(n) if barbe is None else barbe; s.ao = np.ones(n) if ao is None else ao
        s.n = None
    def garder(s, faces):
        t = s.t[faces]; u, inv = np.unique(t, return_inverse=True)
        r = M(s.p[u], s.W[u], s.uv[u], inv.reshape(-1, 3), s.te[u], s.ba[u], s.ao[u]); r.n = None if s.n is None else s.n[u]; return r
    def centres(s): return s.p[s.t].mean(1)

def fusion(L):
    L = [m for m in L if len(m.t)]; d = np.cumsum([0] + [len(m.p) for m in L])
    r = M(np.vstack([m.p for m in L]), np.vstack([m.W for m in L]), np.vstack([m.uv for m in L]), np.vstack([m.t + d[i] for i, m in enumerate(L)]),
          np.concatenate([m.te for m in L]), np.concatenate([m.ba for m in L]), np.concatenate([m.ao for m in L]))
    r.n = np.vstack([m.n for m in L]); return r

def normales(m):
    """normales lissées à travers les coutures d'image"""
    cle = np.unique(np.round(m.p * 500).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)
    a, b, c = (m.p[m.t[:, i]] for i in range(3)); fn = np.cross(b - a, c - a); N = np.zeros((cle.max() + 1, 3))
    for i in range(3): np.add.at(N, cle[m.t[:, i]], fn)
    N = N[cle]; l = np.linalg.norm(N, axis=1); N[l > 0] /= l[l > 0, None]; N[l == 0] = (0, 1, 0); m.n = N; return m

def triangler(F, VT, V):
    """rend (sommets uniques (v, vt), triangles)"""
    ids, tri = {}, []
    for f in F:
        q = []
        for c in f:
            if c not in ids: ids[c] = len(ids)
            q.append(ids[c])
        for i in range(1, len(q) - 1): tri.append((q[0], q[i], q[i + 1]))
    paires = list(ids)
    return np.array([p[0] for p in paires]), np.array([VT[p[1]] if p[1] >= 0 else (0, 0) for p in paires]), np.array(tri)

def alleger(m, cible_t):
    """fusion d'arêtes par erreur quadrique (on déplace un sommet sur son voisin : aucun attribut à recalculer). Calculs en nombres simples : bien plus rapide."""
    if len(m.t) <= cible_t: return m
    P = m.p.tolist(); n = len(P); tri = m.t.tolist(); vivant = [True] * len(tri); te = m.te.tolist()
    Wd = [{b: w for b, w in enumerate(l) if w > 1e-4} for l in m.W.tolist()]
    voisF = [set() for _ in range(n)]
    for i, t in enumerate(tri):
        for v in t: voisF[v].add(i)
    Q = [[0.0] * 10 for _ in range(n)]; aretes = {}
    def croix(a, b, c):
        ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]; vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
        return uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
    def plan(a, b, c, p, k, qui):
        d = -(a * p[0] + b * p[1] + c * p[2])
        K = (a * a * k, a * b * k, a * c * k, a * d * k, b * b * k, b * c * k, b * d * k, c * c * k, c * d * k, d * d * k)
        for v in qui:
            q = Q[v]
            for j in range(10): q[j] += K[j]
    for i, t in enumerate(tri):
        nx, ny, nz = croix(P[t[0]], P[t[1]], P[t[2]]); l = math.sqrt(nx * nx + ny * ny + nz * nz)
        if l > 1e-12: plan(nx / l, ny / l, nz / l, P[t[0]], 0.02 + l, t)
        for k in range(3):
            u, v = t[k], t[(k + 1) % 3]; aretes.setdefault((u, v) if u < v else (v, u), []).append(i)
    bord = [False] * n
    for (u, v), f in aretes.items():
        if len(f) != 1: continue
        t = tri[f[0]]; nx, ny, nz = croix(P[t[0]], P[t[1]], P[t[2]]); d = (P[v][0] - P[u][0], P[v][1] - P[u][1], P[v][2] - P[u][2])
        px, py, pz = d[1] * nz - d[2] * ny, d[2] * nx - d[0] * nz, d[0] * ny - d[1] * nx; l = math.sqrt(px * px + py * py + pz * pz)
        bord[u] = bord[v] = True
        if l < 1e-12: continue
        plan(px / l, py / l, pz / l, P[u], 3 * (0.02 + d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), (u, v))
    ver = [0] * n; tas = []
    def pousser(u):
        if not voisF[u]: return
        vs = set()
        for i in voisF[u]: vs.update(tri[i])
        vs.discard(u); bu = bord[u]; t = te[u]; qu = Q[u]; pu = P[u]; wu = Wd[u]
        for v in vs:
            if (bu and not bord[v]) or t != te[v]: continue
            qv = Q[v]; x, y, z = P[v]; q = [qu[j] + qv[j] for j in range(10)]
            e = q[0] * x * x + q[4] * y * y + q[7] * z * z + 2 * (q[1] * x * y + q[2] * x * z + q[5] * y * z + q[3] * x + q[6] * y + q[8] * z) + q[9]
            wv = Wd[v]; dw = 0.0
            for b in wu: dw += abs(wu[b] - wv.get(b, 0.0))
            for b in wv:
                if b not in wu: dw += wv[b]
            l2 = (pu[0] - x) ** 2 + (pu[1] - y) ** 2 + (pu[2] - z) ** 2
            heapq.heappush(tas, (e + 2e-4 * l2 * (1 + 6 * dw), u, v, ver[u], ver[v]))
    for u in range(n): pousser(u)
    nt = len(tri)
    while nt > cible_t and tas:
        _, u, v, a, b = heapq.heappop(tas)
        if ver[u] != a or ver[v] != b or not voisF[u]: continue
        communs = [i for i in voisF[u] if v in tri[i]]
        if not communs or (bord[u] and len(communs) != 1): continue
        ok = True
        for i in voisF[u]:
            t = tri[i]
            if v in t: continue
            n0 = croix(P[t[0]], P[t[1]], P[t[2]]); n1 = croix(*[P[v if w == u else w] for w in t])
            l0 = n0[0] ** 2 + n0[1] ** 2 + n0[2] ** 2; l1 = n1[0] ** 2 + n1[1] ** 2 + n1[2] ** 2
            if l1 < 1e-18 or (l0 > 1e-18 and (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2]) / math.sqrt(l0 * l1) < 0.1): ok = False; break
        if not ok: continue
        for i in list(voisF[u]):
            if v in tri[i]:
                vivant[i] = False; nt -= 1
                for w in tri[i]: voisF[w].discard(i)
            else:
                tri[i] = [v if w == u else w for w in tri[i]]; voisF[v].add(i)
        voisF[u] = set(); Q[v] = [Q[v][j] + Q[u][j] for j in range(10)]; ver[u] += 1; ver[v] += 1; bord[v] = bord[v] or bord[u]
        pousser(v)
        vs = set()
        for i in voisF[v]: vs.update(tri[i])
        vs.discard(v)
        for w in vs: pousser(w)
    r = M(m.p, m.W, m.uv, [t for i, t in enumerate(tri) if vivant[i]], m.te, m.ba, m.ao); r.n = m.n
    return r.garder(np.ones(len(r.t), bool))

# ---------------------------------------------------------------- atlas : grille 4 x 4 de cases de 512
TA, TC = 2048, 512
ATLAS = Image.new('RGB', (TA, TA), (128, 128, 128)); CASES = {}

def case(nom, i):
    CASES[nom] = i; return i

def uv_case(uv, i):  # uv d'origine (v vers le haut) -> atlas (v = 0 en bas, comme three avec flipY)
    cx, cy = i % 4, i // 4
    u = np.clip(uv[:, 0], 0.002, 0.998); v = np.clip(uv[:, 1], 0.002, 0.998)
    return np.stack([(cx + u) / 4, (3 - cy + v) / 4], 1)

def coller(i, img): ATLAS.paste(img.convert('RGB').resize((TC, TC), Image.LANCZOS), ((i % 4) * TC, (i // 4) * TC))

def img(chemin, mode='RGB', t=TC):
    return np.asarray(Image.open(chemin).convert(mode).resize((t, t), Image.LANCZOS), float) / 255

def etaler(a, masque, pas=10):
    """prolonge les couleurs hors des îlots d'image : pas de liseré aux coutures"""
    a = a.copy(); m = masque.copy()
    for _ in range(pas):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            d = np.roll(m, (dy, dx), (0, 1)) & ~m
            a[d] = np.roll(a, (dy, dx), (0, 1))[d]; m |= d
    return a

def masque_uv(VT, F, t=TC):
    im = Image.new('L', (t, t), 0); d = ImageDraw.Draw(im)
    for f in F:
        d.polygon([(VT[c[1]][0] * t, (1 - VT[c[1]][1]) * t) for c in f], fill=255, outline=255)
    return np.asarray(im) > 0

def u8(a): return Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8))

CORPS_F = [f for f, g in zip(BF, BG) if g == 'body']

def case_peau(nom, i, chemin):
    """détail de la peau : couleur divisée par la teinte moyenne (la couleur de peau vient de la palette du jeu)"""
    a = img(chemin) ** 2.2; m = masque_uv(BVT, CORPS_F)
    med = np.median(a[m], 0)
    r = a / med
    lum = r.mean(2, keepdims=True); r = lum + (r - lum) * 0.9
    r = np.clip(r, 0.05, 2.4) ** (1 / 2.2) * 0.5
    coller(case(nom, i), u8(etaler(r, m)))

def case_habit(nom, i, dossier, fichier, mode):
    """R : lumière (plis, occlusion, trame), G : opacité, B : inutilisé"""
    d = os.path.join(A.pack, 'clothes', dossier)
    ao = img(os.path.join(d, fichier + '_ao.png'), 'L') if os.path.exists(os.path.join(d, fichier + '_ao.png')) else np.ones((TC, TC))
    _, VT, F, _ = lire_obj(os.path.join(d, dossier + '.obj') if os.path.exists(os.path.join(d, dossier + '.obj')) else os.path.join(d, 'fedora.obj'))
    m = masque_uv(VT, F)
    dif = img(os.path.join(d, fichier + '_diffuse.png'), 'L')
    if mode == 'toile':     # toile et cuir : on garde le dessin de la matière
        l = dif * (0.45 + 0.55 * ao)
    else:                   # tissu : plis et ombres seulement (pas de logo ni de rayure d'origine)
        l = ao ** 1.15
        nf = os.path.join(d, fichier + '_normal.png')
        if os.path.exists(nf):
            n = img(nf)
            relief = (n[..., 1] - 0.5) * 0.9 + (n[..., 0] - 0.5) * 0.25
            flou = np.asarray(u8(np.clip(relief + 0.5, 0, 1)).filter(ImageFilter.GaussianBlur(9)), float) / 255 - 0.5
            l = l * np.clip(1 + (relief - flou) * 0.8 + flou * 0.6, 0.6, 1.35)
    l = l / max(1e-6, np.median(l[m]))
    l = np.clip(l, 0.05, 1.35) * 0.5
    a = np.stack([l, np.ones_like(l), l], 2)
    coller(case(nom, i), u8(etaler(a, m, 40)))

def case_alpha(nom, i, chemin, gamma=1.0):
    """cheveux, sourcils : R lumière, G opacité"""
    a = img(chemin, 'RGBA'); al = a[..., 3]; l = a[..., :3].mean(2); m = al > 0.5
    l = (l / max(0.03, np.mean(l[m]))) ** 0.8; l = np.clip(l, 0.1, 2.0) * 0.5
    l = etaler(l, al > 0.2, 14); al = np.clip(al * gamma, 0, 1)
    coller(case(nom, i), u8(np.stack([l, al, l], 2)))

def case_yeux(nom, i, chemin):
    a = img(chemin); l = a.mean(2); sat = a.max(2) - a.min(2)
    iris = np.clip((sat - 0.12) * 5, 0, 1)
    coller(case(nom, i), u8(np.stack([l, iris, l], 2)))

def case_imprime(nom, i):
    """chemise à fleurs : R fleurs, G feuillage (dessiné ici, se raccorde bord à bord)"""
    rng = np.random.RandomState(7); S = 1024
    fe = Image.new('L', (S, S), 0); fl = Image.new('L', (S, S), 0)
    def feuille(d, x, y, a, L, l):
        pts = []
        for k in range(21):
            t = k / 20; w = l * math.sin(math.pi * t) ** 0.8 * (1 - 0.35 * t) * (1 + 0.25 * (k % 3 == 1))
            pts.append((t * L, w))
        P = pts + [(x_, -w) for x_, w in reversed(pts)]
        c, s = math.cos(a), math.sin(a)
        d.polygon([(x + px * c - py * s, y + px * s + py * c) for px, py in P], fill=255)
        d.line([(x, y), (x + L * c, y + L * s)], fill=60, width=3)
    def fleur(d, x, y, R, a0):
        for p in range(5):
            a = a0 + p * 2 * math.pi / 5
            pts = [(x, y)]
            for k in range(13):
                t = a - 0.68 + 1.36 * k / 12; r = R * (0.86 + 0.14 * math.sin(3 * math.pi * k / 12) ** 2)
                pts.append((x + r * math.cos(t), y + r * math.sin(t)))
            d.polygon(pts, fill=255)
            d.line(pts[:1] + [pts[1]], fill=40, width=4)
            for q in (-0.22, 0, 0.22): d.line([(x, y), (x + R * 0.6 * math.cos(a + q), y + R * 0.6 * math.sin(a + q))], fill=110, width=3)
        d.ellipse([x - R * 0.14, y - R * 0.14, x + R * 0.14, y + R * 0.14], fill=50)
        d.line([(x, y), (x + R * 0.55 * math.cos(a0 + 0.6), y + R * 0.55 * math.sin(a0 + 0.6))], fill=255, width=7)
    def partout(f, d, x, y, *q):
        for dx in (-S, 0, S):
            for dy in (-S, 0, S): f(d, x + dx, y + dy, *q)
    dfe = ImageDraw.Draw(fe); dfl = ImageDraw.Draw(fl)
    for gx in range(6):
        for gy in range(6):
            partout(feuille, dfe, (gx + rng.rand() * 0.8) * S / 6, (gy + rng.rand() * 0.8) * S / 6, rng.rand() * 7, 120 + rng.rand() * 110, 30 + rng.rand() * 26)
    for gx in range(3):
        for gy in range(3):
            x = (gx + 0.5 * (gy % 2) + 0.2 + rng.rand() * 0.3) * S / 3; y = (gy + 0.2 + rng.rand() * 0.4) * S / 3
            partout(fleur, dfl, x, y, 92 + rng.rand() * 40, rng.rand() * 7)
    a = np.stack([np.asarray(fl, float), np.asarray(fe, float), np.zeros((S, S))], 2) / 255
    coller(case(nom, i), u8(a))

S = os.path.join(A.pack, 'skins')
case_peau('peauH', 0, os.path.join(S, 'young_caucasian_male', 'young_lightskinned_male_diffuse.png'))
case_peau('peauF', 1, os.path.join(S, 'young_caucasian_female', 'young_lightskinned_female_diffuse.png'))
case_peau('peauHV', 2, os.path.join(S, 'old_caucasian_male', 'old_lightskinned_male_diffuse.png'))
case_peau('peauFV', 3, os.path.join(S, 'old_caucasian_female', 'old_lightskinned_female_diffuse.png'))
case_habit('tee', 4, 'male_casualsuit04', 'male_casualsuit04', 'tissu')
case_habit('chemise', 5, 'male_casualsuit01', 'male_casualsuit01', 'tissu')
case_habit('veste', 6, 'male_casualsuit05', 'male_casualsuit05', 'tissu')
case_habit('jeanH', 7, 'male_casualsuit04', 'male_casualsuit04', 'toile')
case_habit('teeF', 8, 'female_casualsuit01', 'female_casualsuit01', 'tissu')
case_habit('jeanF', 9, 'female_casualsuit01', 'female_casualsuit01', 'toile')
case_habit('basket', 10, 'shoes05', 'shoes05', 'toile')
case_imprime('fleurs', 11)
H = os.path.join(A.pack, 'hair')
case_alpha('cheveux1', 12, os.path.join(H, 'short02', 'short02_diffuse.png'), 1.25)
case_alpha('cheveux2', 13, os.path.join(H, 'long01', 'long01_diffuse.png'), 1.2)
case_yeux('yeux', 14, os.path.join(A.pack, 'eyes', 'materials', 'brown_eye.png'))
# case 15 : quatre petites images de 256 (bob, queue, tresse, sourcils)
def petite(i, q, chemin, gamma):
    a = img(chemin, 'RGBA', 256); al = a[..., 3]; l = a[..., :3].mean(2); m = al > 0.4
    l = (l / max(0.03, np.mean(l[m]) if m.any() else 0.5)) ** 0.8; l = np.clip(l, 0.1, 2.0) * 0.5; l = etaler(l, al > 0.2, 8)
    ATLAS.paste(u8(np.stack([l, np.clip(al * gamma, 0, 1), l], 2)), ((i % 4) * TC + (q % 2) * 256, (i // 4) * TC + (q // 2) * 256))
petite(15, 0, os.path.join(H, 'bob01', 'bob01_diffuse.png'), 1.2)
petite(15, 1, os.path.join(H, 'ponytail01', 'ponytail01_diffuse.png'), 1.2)
petite(15, 2, os.path.join(H, 'braid01', 'braid01_diffuse.png'), 1.2)
petite(15, 3, os.path.join(A.pack, 'eyebrows', 'eyebrow001', 'eyebrow001.png'), 1.5)

def uv_petite(uv, q):
    u = uv_case(uv, 15); base = np.array([3 / 4, 0.0])
    loc = (u - base) * 4  # 0..1 dans la case
    qx, qy = q % 2, q // 2
    return base + np.stack([(qx + loc[:, 0]) / 2, ((1 - qy) + loc[:, 1]) / 2], 1) / 4

# ---------------------------------------------------------------- pièces ajustées au corps (.mhclo)
def lire_mhclo(f):
    L = open(f, encoding='utf-8', errors='replace').read().split('\n')
    ech = {}; verts = []; supp = set(); mode = None; obj = None
    for l in L:
        p = l.split()
        if not p or l.startswith('#'): continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): ech[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == 'obj_file': obj = p[1]
        elif p[0] == 'verts': mode = 'v'
        elif p[0] == 'delete_verts': mode = 'd'
        elif p[0] == 'weights': mode = None
        elif mode == 'v' and p[0].isdigit():
            if len(p) >= 9: verts.append(((int(p[0]), int(p[1]), int(p[2])), (float(p[3]), float(p[4]), float(p[5])), (float(p[6]), float(p[7]), float(p[8]))))
            else: verts.append(((int(p[0]),) * 3, (1, 0, 0), (0, 0, 0)))
        elif mode == 'd':
            i = 0
            while i < len(p):
                if i + 2 < len(p) and p[i + 1] == '-': supp.update(range(int(p[i]), int(p[i + 2]) + 1)); i += 3
                elif p[i].isdigit(): supp.add(int(p[i])); i += 1
                else: mode = None; break
    return dict(ech=ech, verts=verts, supp=supp, obj=obj)

class Ajuste:
    def __init__(s, dossier, nom):
        d = os.path.join(A.pack, dossier, nom)
        f = [x for x in os.listdir(d) if x.endswith(('.mhclo',))][0]
        s.c = lire_mhclo(os.path.join(d, f))
        _, s.VT, s.F, _ = lire_obj(os.path.join(d, s.c['obj']))
        iv = np.array([v[0] for v in s.c['verts']]); w = np.array([v[1] for v in s.c['verts']], float)
        s.iv, s.w, s.o = iv, w, np.array([v[2] for v in s.c['verts']])
        ww = np.clip(w, 0, None); ww /= ww.sum(1, keepdims=True)
        s.W = (W[iv] * ww[..., None]).sum(1)
    def positions(s, V):
        k = []
        for ax, i in (('x', 0), ('y', 1), ('z', 2)):
            a, b, d = s.c['ech'].get(ax, (0, 1, 1.0))
            k.append(abs(V[a][i] - V[b][i]) / d if ax in s.c['ech'] else 1.0)
        return (V[s.iv] * s.w[..., None]).sum(1) + s.o * np.array(k)
    def mesh(s, V, T, teinte, i_case=None, petite_q=None):
        iv, uv, tri = triangler(s.F, s.VT, None)
        P = placer(s.positions(V), s.W, T)
        u = uv_petite(uv, petite_q) if petite_q is not None else uv_case(uv, i_case)
        return normales(M(P[iv], s.W[iv], u, tri, teinte))

# ---------------------------------------------------------------- les corps
UNI = 'universal-%s-%s-averagemuscle-averageweight'
CORPS = {
    'H1': [('caucasian-male-young', 1.0), ('universal-male-young-maxmuscle-averageweight', 0.3)],
    'H2': [('african-male-young', 1.0), ('universal-male-young-maxmuscle-averageweight', 0.2)],
    'H3': [('caucasian-male-old', 1.0)],
    'F1': [('caucasian-female-young', 1.0), (UNI % ('female', 'young'), 0.7)],
    'F2': [('african-female-young', 1.0), (UNI % ('female', 'young'), 0.5)],
    'F3': [('caucasian-female-old', 1.0)],
}
FORMES = {k: forme(v) for k, v in CORPS.items()}
AJ = {k: ajustement(v) for k, v in FORMES.items()}

PEAU, HAUT, HAUT2, JEAN, CHAUS, SEMEL, CHEV, ACC, IRIS, OEIL, BLANC, NOIR = range(12)

PV = {}
def peau_du_corps(k, i_case):
    """toute la peau d'un corps, en un maillage"""
    V = FORMES[k]; P = placer(V, W, AJ[k]); iv, uv, tri = triangler(CORPS_F, BVT, None)
    ao = np.ones(len(iv)); p = P[iv]
    sous = (p[:, 1] > 14.6) & (p[:, 1] < 15.45) & (np.abs(p[:, 2]) < 0.8)
    ao[sous] = 0.86
    m = M(p, W[iv], uv_case(uv, i_case), tri, PEAU, ao=ao)
    m.base = iv
    return normales(m)

# barbe : bas du visage, repéré dans la boîte de la tête (nez vers y = 16.1, menton 15.3)
def barbe(m):
    x, y, z = m.p[:, 0], m.p[:, 1], np.abs(m.p[:, 2])
    def doux(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
    zone = doux(-0.25, 0.3, x) * (1 - doux(15.95, 16.15, y - 0.28 * doux(0.45, 0.85, z))) * doux(15.0, 15.25, y)
    levres = (np.abs(y - 15.83) < 0.13) & (z < 0.34) & (x > 0.6)
    zone[levres] *= 0.1
    return zone

def dedans(m, e=0.08):
    m.p = m.p - m.n * e; return m

def cuir(m):
    x, y, z = m.p[:, 0], m.p[:, 1], np.abs(m.p[:, 2])
    ligne = np.interp(x, [-1.1, -0.55, -0.15, 0.25, 0.7, 1.2], [16.05, 16.45, 17.0, 17.15, 17.45, 17.55])
    t = np.clip((y - ligne) / 0.22 + 0.5, 0, 1); return t * t * (3 - 2 * t)

def decouper(m, faces): return m.garder(faces)

def rabattre(m, y, sens):
    """après une coupe : le bord est ramené exactement à la hauteur y (ourlet net)"""
    ar = {}
    for t in m.t:
        for k in range(3):
            e = tuple(sorted((int(t[k]), int(t[(k + 1) % 3])))); ar[e] = ar.get(e, 0) + 1
    for (u, v), c in ar.items():
        if c == 1:
            for w in (u, v):
                if abs(m.p[w, 1] - y) < 0.5: m.p[w, 1] = y
    return m

def bras(m, f=None):
    s = m.W[:, [BRG, AVG, MNG, BRD, AVD, MND]].sum(1)
    return s[m.t].mean(1) > 0.5
def jambe(m):
    s = m.W[:, [CUG, TIG, PIG, CUD, TID, PID]].sum(1)
    return s[m.t].mean(1) > 0.5

PIECES = {}
def poser(nom, m, hd, bs):
    PIECES[nom] = alleger(m, hd); PIECES[nom + '~'] = alleger(PIECES[nom], bs)

yeux = Ajuste('eyes', 'low-poly') if os.path.exists(os.path.join(A.pack, 'eyes', 'low-poly', 'low-poly.mhclo')) else None
sourcil = Ajuste('eyebrows', 'eyebrow001')

# ---- têtes
for k, case_ in (('H1', 0), ('H2', 0), ('H3', 2), ('F1', 1), ('F2', 1), ('F3', 3)):
    peau = peau_du_corps(k, case_); c = peau.centres()
    tete = decouper(peau, (c[:, 1] > 14.15) & ~bras(peau) & (np.abs(c[:, 2]) < 1.35))
    tete.ba = barbe(tete) if k[0] == 'H' else np.zeros(len(tete.p))
    c2 = cuir(tete); tete.ba = np.where(c2 > 0.01, -c2, tete.ba)
    vis = (tete.centres()[:, 1] > 15.2)
    visage = alleger(decouper(tete, vis), 2900)
    cou = alleger(decouper(tete, ~vis), 420)
    y = yeux.mesh(FORMES[k], AJ[k], OEIL, CASES['yeux'])
    so = sourcil.mesh(FORMES[k], AJ[k], CHEV, petite_q=3); so.p += so.n * 0.012
    PIECES['tete' + k] = fusion([visage, cou, alleger(y, 160), so])
    PIECES['tete' + k + '~'] = fusion([alleger(visage, 420), alleger(cou, 80), alleger(y, 40), so])
    print('tete', k, len(PIECES['tete' + k].t), len(PIECES['tete' + k + '~'].t), flush=True)

# ---- tenues : un jeu par sexe
def vetement(dossier, nom, k, teinte, i_case):
    a = Ajuste(dossier, nom); m = a.mesh(FORMES[k], AJ[k], teinte, i_case); return m, a.c['supp']

def composantes(m):
    cle = np.unique(np.round(m.p * 500).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)
    par = list(range(cle.max() + 1))
    def f(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for t in m.t:
        a, b, c = (f(int(cle[v])) for v in t); par[b] = a; par[f(c)] = a
    lab = np.array([f(int(cle[v])) for v in m.t[:, 0]])
    return [np.where(lab == l)[0] for l in np.unique(lab)]

def haut_bas(m):
    """sépare un ensemble en haut et bas (morceaux séparés du maillage)"""
    h = np.zeros(len(m.t), bool); b = np.zeros(len(m.t), bool)
    for f in composantes(m):
        c = m.p[m.t[f]].reshape(-1, 3)
        if c[:, 1].max() < 4: continue          # chaussettes, chaussures
        if c[:, 1].min() < 5.0 and c[:, 1].max() < 12.3: b[f] = True
        else: h[f] = True
    return m.garder(h), m.garder(b)

# textures : repérer les triangles du haut quand haut et bas partagent l'image
ENS = {}
for sexe, k in (('', 'H1'), ('F', 'F1')):
    peau = peau_du_corps(k, 0 if sexe == '' else 1)
    cp = peau.centres(); enbras = bras(peau); enjambe = jambe(peau)
    def visible(supp, sel):
        cache = np.isin(peau.base, np.fromiter(supp, int))
        return decouper(peau, sel & ~cache[peau.t].all(1))
    def peau_bras(y_max, mains_hd=1300, mains_bs=220):
        sel = enbras & (cp[:, 1] < y_max)
        m = decouper(peau, sel)
        hm = np.clip(m.W[:, [MNG, MND]].sum(1) * 2 - 0.6, 0, 1)[:, None]
        m.p = m.p - m.n * 0.065 * (1 - hm)
        for os_main, cote in ((MNG, -1), (MND, 1)):
            f = (m.W[:, os_main] > 0.5) & (m.p[:, 2] * cote > 0)
            if not f.any(): continue
            p = m.p[f]; haut = p[p[:, 1] > np.percentile(p[:, 1], 85)].mean(0); bas_ = p[p[:, 1] < np.percentile(p[:, 1], 6)].mean(0)
            axe = (bas_ - haut) / np.linalg.norm(bas_ - haut); d = p - haut; t = (d @ axe)[:, None]
            L = np.percentile(t, 99); k = 1 - 0.42 * np.clip((t / L - 0.42) / 0.3, 0, 1)
            m.p[f] = haut + axe * t + (d - axe * t) * k + m.n[f] * 0.04 * np.clip((t / L - 0.3) / 0.3, 0, 1)
        return m
    def peau_jambes(y_max):
        sel = (enjambe | (cp[:, 1] < 9.0)) & ~enbras & (cp[:, 1] < y_max) & (cp[:, 1] > 1.0)
        m = decouper(peau, sel); m.p = m.p - m.n * 0.04
        return m
    mains = peau_bras(9.7); avant = peau_bras(11.9); nu = fusion([peau_bras(99), dedans(decouper(peau, ~enbras & (cp[:, 1] > 12.4) & (cp[:, 1] <= 14.3) & (np.abs(cp[:, 2]) < 1.9)))])
    def habille(m, ph, pb):
        hd = [alleger(ph[0], ph[1])] + [alleger(m, pb[0])]
        return fusion(hd)

    # ---- hauts
    tee_src, tee_supp = vetement('clothes', 'male_casualsuit04' if sexe == '' else 'female_casualsuit01', k, HAUT, CASES['tee' + sexe])
    tee, jean = haut_bas(tee_src)
    tee.p = tee.p + tee.n * 0.015
    chem_src, _ = vetement('clothes', 'male_casualsuit01', k, HAUT, CASES['chemise'])
    chem, _ = haut_bas(chem_src)
    veste_src, _ = vetement('clothes', 'male_casualsuit05', k, HAUT, CASES['veste'])
    veste, _ = haut_bas(veste_src)
    def manches(m, y):
        c = m.centres(); hors = bras(m) & (c[:, 1] < y)
        return rabattre(decouper(m, ~hors), y, 1)
    chem_c = manches(chem, 11.75); deb = manches(tee, 13.7)
    def top(nom, habit, peaux, hd=2600, bs=520):
        habit = rabattre(decouper(habit, habit.centres()[:, 1] > 9.45), 9.45, 1); habit.p = habit.p + habit.n * 0.03
        pe = fusion([p for p in peaux])
        PIECES[nom + sexe] = fusion([alleger(habit, hd), alleger(pe, 2200)])
        PIECES[nom + sexe + '~'] = fusion([alleger(habit, bs), alleger(pe, 320)])
        print(nom + sexe, len(PIECES[nom + sexe].t), len(PIECES[nom + sexe + '~'].t), flush=True)
    top('tshirt', tee, [peau_bras(13.2)])
    top('chemise', chem_c, [peau_bras(12.3), dedans(decouper(peau, ~enbras & (cp[:, 1] > 13.2) & (cp[:, 1] <= 14.3) & (cp[:, 0] > 0.2) & (np.abs(cp[:, 2]) < 0.8)))])
    top('manches', chem, [mains], 2900)
    top('veste', veste, [mains], 3200, 700)
    top('debardeur', deb, [nu])

    # ---- bas
    bsk, _ = vetement('clothes', 'shoes05', k, CHAUS, CASES['basket'])
    bsk = decouper(bsk, bsk.centres()[:, 1] < 1.55)
    bsk.te = np.where(bsk.p[:, 1] < 0.3, SEMEL, CHAUS)
    bsk = alleger(bsk, 900); bsk_b = alleger(bsk, 200)
    _, jean = haut_bas(vetement('clothes', 'male_casualsuit04' if sexe == '' else 'female_casualsuit01', k, JEAN, CASES['jean' + ('H' if sexe == '' else 'F')])[0])
    jc = jean.centres()
    short = rabattre(decouper(jean, jc[:, 1] > 5.6), 5.6, 1)
    short.p[:, [0, 2]] += short.n[:, [0, 2]] * np.clip((7.5 - short.p[:, 1]) / 1.9, 0, 1)[:, None] * 0.07
    jambes = peau_jambes(6.3)
    PIECES['pantalon' + sexe] = fusion([alleger(jean, 1900), bsk]); PIECES['pantalon' + sexe + '~'] = fusion([alleger(jean, 380), bsk_b])
    PIECES['short' + sexe] = fusion([alleger(short, 1400), alleger(jambes, 1300), bsk]); PIECES['short' + sexe + '~'] = fusion([alleger(short, 300), alleger(jambes, 260), bsk_b])
    PIECES['jambes' + sexe] = fusion([alleger(peau_jambes(9.2), 1500), bsk]); PIECES['jambes' + sexe + '~'] = fusion([alleger(peau_jambes(9.2), 300), bsk_b])
    print('bas', sexe, len(PIECES['pantalon' + sexe].t), len(PIECES['short' + sexe].t), len(PIECES['jambes' + sexe].t), flush=True)

# ---- chevelures (posées sur la tête du corps de base)
for nom, dossier, k, i_case, q, hd, bs in (
        ('court', 'short01', 'H1', None, None, 1800, 420), ('degrade', 'short02', 'H1', 'cheveux1', None, 1672, 420), ('mi', 'short03', 'H1', None, None, 1800, 420),
        ('rond', 'short04', 'F1', None, None, 1000, 320), ('long', 'long01', 'F1', 'cheveux2', None, 2054, 520), ('carre', 'bob01', 'F1', None, 0, 1900, 520),
        ('queue', 'ponytail01', 'F1', None, 1, 1900, 500), ('tresse', 'braid01', 'F1', None, 2, 1900, 500)):
    a = Ajuste('hair', dossier)
    if i_case: m = a.mesh(FORMES[k], AJ[k], CHEV, CASES[i_case])
    elif q is not None: m = a.mesh(FORMES[k], AJ[k], CHEV, petite_q=q)
    else: m = a.mesh(FORMES[k], AJ[k], CHEV, CASES['cheveux1'])   # même grain de mèches, projeté
    if nom in ('court', 'mi', 'rond'):   # mèches prises dans une zone pleine de la chevelure longue : aucun trou
        g = np.stack([0.12 + 0.3 * np.abs((np.arctan2(m.p[:, 2], m.p[:, 0]) * 1.1) % 2.0 - 1.0), 0.3 + 0.5 * np.clip((m.p[:, 1] - 15) / 3.4, 0, 1)], 1)
        m.uv = uv_case(g, CASES['cheveux2'])
    c0 = np.array([0.0, 16.7, 0.0]); m.p = c0 + (m.p - c0) * np.array([1.035, 1.025, 1.035])
    PIECES['poil_' + nom] = alleger(m, hd); PIECES['poil_' + nom + '~'] = alleger(m, bs)
    if nom in ('court', 'mi', 'rond'):
        for n_ in ('poil_' + nom, 'poil_' + nom + '~'): PIECES[n_].p = PIECES[n_].p + PIECES[n_].n * 0.035
    print('cheveux', nom, len(PIECES['poil_' + nom].t), len(PIECES['poil_' + nom + '~'].t), flush=True)

# ---------------------------------------------------------------- écriture
ECH = 1400.0
tampon = bytearray(); index = {}
for nom, m in PIECES.items():
    if len(m.p) > 65000: raise SystemExit('trop de sommets : ' + nom)
    while len(tampon) % 4: tampon.append(0)
    o = len(tampon); b0, b1, w = deux(m.W)
    for i in range(len(m.p)):
        p = np.clip(np.round(m.p[i] * ECH), -32767, 32767).astype(int); n = np.clip(np.round(m.n[i] * 127), -127, 127).astype(int)
        uv = np.clip(np.round(m.uv[i] * 65535), 0, 65535).astype(int)
        tampon += struct.pack('<3h3bx2H4B2B', *p, *n, *uv, int(b0[i]), int(b1[i]), int(round(float(w[i]) * 255)), int(m.te[i]), int(round(float(np.clip(m.ao[i], 0, 1.27)) * 200)), int(round(float(np.clip(m.ba[i], -1, 1)) * 127))  & 255)
    oi = len(tampon); tampon += m.t.astype('<u2').tobytes()
    index[nom] = [o, len(m.p), oi, len(m.t)]

buf = io.BytesIO(); ATLAS.save(buf, 'JPEG', quality=84, subsampling=0, optimize=True)
os.makedirs(SORTIE, exist_ok=True)
sortie = os.path.join(SORTIE, 'humains.js')
with open(sortie, 'w', encoding='utf-8', newline='\n') as f:
    f.write('/* Grand Thune City : corps, visages, cheveux et vêtements réalistes, dérivés de MakeHuman (CC0, voir LICENCES.md).\n * Fichier fabriqué par tools/gtc-humains.py : ne pas modifier à la main. */\n')
    f.write('GTC3D.humains={ech:%d,cases:%s,pieces:%s,\ndonnees:"%s",\natlas:"data:image/jpeg;base64,%s"};\n' % (int(ECH), json.dumps(CASES), json.dumps(index, separators=(',', ':')), base64.b64encode(bytes(tampon)).decode(), base64.b64encode(buf.getvalue()).decode()))
ATLAS.save(os.path.join(os.path.dirname(A.mh), 'atlas-controle.jpg'), quality=90)
print('pieces', len(PIECES), 'triangles', sum(len(m.t) for m in PIECES.values()), 'octets', os.path.getsize(sortie), 'atlas', len(buf.getvalue()))
