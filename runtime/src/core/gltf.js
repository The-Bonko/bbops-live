// bbops live — a glTF or GLB model read into plain triangles, for Mesh In (meshes.js, meshvolume.js).
//
// What it gives, for the whole scene at once (every node with its transform worked in):
//
//   positions  Float32Array, x y z per corner, in the space of the model with y downwards (as the canvas has it)
//   indices    Uint32Array, three corners per triangle
//   colors     Float32Array, r g b per corner: COLOR_0 times the base colour of its material, in linear light
//   uvs        Float32Array, u v per corner (0 where a primitive has none)
//   normals    Float32Array, x y z per corner, the way the surface faces there (y downwards); 0 0 0 where the model gives none
//   materials  Uint16Array, which material every triangle has
//   looks      per material: { texture: the index of its base colour picture or -1, uv: which TEXCOORD it reads }
//   images     per picture: { bytes: Uint8Array, type: its MIME type }
//
// Only the core of glTF 2.0: compressed meshes (Draco, meshopt) and sparse accessors are not read, and say so.
// Pure: it runs in a worker, and in Node for the tests. fetchBytes(url) loads a file a .gltf points to.

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const KINDS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5125: 1, 5126: 1 };
const UNREAD = ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_meshopt_compression'];

export async function readGltf(bytes, opts = {}) {
  const { json, read, looks, plain, images } = await openGltf(bytes, opts);
  return soupOf(json, read, looks, plain, images);
}

// The file itself: its description, a reader of its accessors, its materials and its pictures.
async function openGltf(bytes, { base = '', fetchBytes = null } = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let json, bin = null;
  if (u8.length >= 12 && new DataView(u8.buffer, u8.byteOffset).getUint32(0, true) === 0x46546c67) { // "glTF"
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    for (let at = 12; at + 8 <= u8.length;) {
      const n = dv.getUint32(at, true), kind = dv.getUint32(at + 4, true), part = u8.subarray(at + 8, at + 8 + n);
      if (kind === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(part));
      else if (kind === 0x004e4942) bin = part;
      at += 8 + n;
    }
    if (!json) throw new Error('this GLB file has no description of its scene');
  } else {
    try { json = JSON.parse(new TextDecoder().decode(u8)); } catch { throw new Error('this is not a glTF or GLB file'); }
  }
  if (!String(json.asset?.version || '').startsWith('2')) throw new Error('only glTF 2.0 can be read (this file is glTF ' + (json.asset?.version || 'of an unknown version') + ')');
  const missing = (json.extensionsRequired || []).filter((e) => UNREAD.includes(e));
  if (missing.length) throw new Error(`this model is compressed (${missing.join(', ')}), which is not read yet: export it again without compression`);

  // The buffers: the part of a GLB, text inside the file, or a file beside it.
  const buffers = await Promise.all((json.buffers || []).map(async (b, i) => {
    if (b.uri === undefined) { if (!bin) throw new Error('buffer ' + i + ' of this model is missing'); return bin; }
    if (b.uri.startsWith('data:')) return dataUri(b.uri);
    if (!fetchBytes) throw new Error(`this .gltf needs the file "${b.uri}" beside it: choose a .glb instead, or give the address of the .gltf`);
    return new Uint8Array(await fetchBytes(new URL(b.uri, base || 'file:///').href));
  }));
  const viewOf = (i) => {
    const v = json.bufferViews[i], b = buffers[v.buffer];
    return { bytes: b.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), stride: v.byteStride || 0 };
  };
  // An accessor as plain numbers, n per element; normalized integers become 0 to 1 (or -1 to 1).
  const read = (i) => {
    const a = json.accessors[i], n = SIZES[a.type], Kind = KINDS[a.componentType];
    if (!n || !Kind) throw new Error('an accessor of this model is of a kind that is not read');
    if (a.sparse) throw new Error('this model has sparse accessors, which are not read yet');
    const out = new Float32Array(a.count * n);
    if (a.bufferView === undefined) return out;
    const { bytes: b, stride } = viewOf(a.bufferView), size = Kind.BYTES_PER_ELEMENT, step = stride || n * size;
    const dv = new DataView(b.buffer, b.byteOffset + (a.byteOffset || 0), b.byteLength - (a.byteOffset || 0));
    const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    const k = a.normalized ? 1 / NORM[a.componentType] : 1;
    for (let e = 0; e < a.count; e++) for (let j = 0; j < n; j++) {
      const v = dv[get](e * step + j * size, true) * k;
      out[e * n + j] = a.normalized && a.componentType !== 5121 && a.componentType !== 5123 ? Math.max(v, -1) : v;
    }
    return out;
  };

  const looks = (json.materials || []).map((m) => {
    const p = m.pbrMetallicRoughness || {}, t = p.baseColorTexture;
    return { factor: (p.baseColorFactor || [1, 1, 1, 1]).slice(0, 3), texture: t ? json.textures?.[t.index]?.source ?? -1 : -1, uv: t?.texCoord || 0 };
  });
  const plain = looks.length; looks.push({ factor: [1, 1, 1], texture: -1, uv: 0 }); // for a primitive without a material
  const images = (json.images || []).map((im) => {
    if (im.bufferView !== undefined) return { bytes: viewOf(im.bufferView).bytes.slice(), type: im.mimeType || 'image/png' };
    if (im.uri?.startsWith('data:')) return { bytes: dataUri(im.uri), type: /^data:([^;,]+)/.exec(im.uri)?.[1] || 'image/png' };
    return { uri: im.uri ? new URL(im.uri, base || 'file:///').href : '', type: im.mimeType || '' };
  });
  if (fetchBytes) for (const im of images) if (im.uri && !im.bytes) { try { im.bytes = new Uint8Array(await fetchBytes(im.uri)); } catch { im.bytes = null; } }
  return { json, read, looks, plain, images };
}

// Every mesh where the nodes of the scene put it, as one soup of triangles (Mesh In as a volume).
function soupOf(json, read, looks, plain, images) {
  const pos = [], col = [], uv = [], nor = [], idx = [], mat = [];
  let corners = 0;
  const scene = json.scenes?.[json.scene ?? 0];
  const roots = scene ? scene.nodes || [] : (json.nodes || []).map((_, i) => i).filter((i) => !(json.nodes || []).some((n) => (n.children || []).includes(i)));
  const visit = (i, parent, seen) => {
    if (seen.has(i)) return;
    seen.add(i);
    const node = json.nodes[i], m = mul(parent, matrixOf(node));
    if (node.mesh !== undefined) for (const prim of json.meshes[node.mesh].primitives || []) {
      const mode = prim.mode ?? 4;
      if (mode < 4) continue; // points and lines have no surface
      if (prim.attributes?.POSITION === undefined) continue;
      if (prim.extensions && UNREAD.some((e) => e in prim.extensions)) throw new Error('this model is compressed, which is not read yet: export it again without compression');
      const p = read(prim.attributes.POSITION), count = p.length / 3;
      const look = looks[prim.material ?? plain] || looks[plain];
      const c = prim.attributes.COLOR_0 !== undefined ? read(prim.attributes.COLOR_0) : null, cn = c ? c.length / count : 0;
      const t = prim.attributes['TEXCOORD_' + look.uv] !== undefined ? read(prim.attributes['TEXCOORD_' + look.uv]) : null;
      const f = prim.attributes.NORMAL !== undefined ? read(prim.attributes.NORMAL) : null;
      for (let v = 0; v < count; v++) {
        const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2];
        pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], -(m[1] * x + m[5] * y + m[9] * z + m[13]), m[2] * x + m[6] * y + m[10] * z + m[14]);
        for (let k = 0; k < 3; k++) col.push(look.factor[k] * (c ? c[v * cn + k] : 1));
        uv.push(t ? t[v * 2] : 0, t ? t[v * 2 + 1] : 0);
        if (f) { // (turned as the corners are; a scale that is not the same along every axis bends it a little, which is close enough here)
          const a = f[v * 3], b2 = f[v * 3 + 1], c2 = f[v * 3 + 2], nx = m[0] * a + m[4] * b2 + m[8] * c2, ny = -(m[1] * a + m[5] * b2 + m[9] * c2), nz = m[2] * a + m[6] * b2 + m[10] * c2, l = Math.hypot(nx, ny, nz) || 1;
          nor.push(nx / l, ny / l, nz / l);
        } else nor.push(0, 0, 0);
      }
      let list = prim.indices !== undefined ? Array.from(read(prim.indices)) : Array.from({ length: count }, (_, k) => k);
      if (mode === 5) list = list.slice(2).flatMap((_, k) => (k % 2 ? [list[k + 1], list[k], list[k + 2]] : [list[k], list[k + 1], list[k + 2]])); // a strip
      if (mode === 6) list = list.slice(2).flatMap((_, k) => [list[0], list[k + 1], list[k + 2]]); // a fan
      for (let k = 0; k + 2 < list.length; k += 3) { idx.push(list[k] + corners, list[k + 1] + corners, list[k + 2] + corners); mat.push(prim.material ?? plain); }
      corners += count;
    }
    for (const ch of node.children || []) visit(ch, m, seen);
  };
  const seen = new Set();
  for (const r of roots) visit(r, IDENTITY, seen);
  if (!idx.length) throw new Error('this model has no triangles');
  return { positions: new Float32Array(pos), indices: new Uint32Array(idx), colors: new Float32Array(col), uvs: new Float32Array(uv), normals: new Float32Array(nor), materials: new Uint16Array(mat), looks, images };
}

function dataUri(uri) {
  const comma = uri.indexOf(','), head = uri.slice(0, comma), body = uri.slice(comma + 1);
  if (/;base64$/.test(head)) {
    const s = atob(body), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  return new TextEncoder().encode(decodeURIComponent(body));
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
// Column-major, as glTF has it.
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
function matrixOf(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

// The model as objects (Mesh In as triangles, meshtris.js): every mesh of the file once, and every node of the scene that
// shows one as an object of its own, with its name, its parent and its transform worked out down the tree. Two nodes that
// show the same mesh share its triangles.
//
//   meshes     per mesh: { corners: Float32Array x y z (the space of the mesh, y upwards as the file has it), normals
//              (0 0 0 where it has none), uvs, colors (r g b, COLOR_0 in linear light, 1 without), indices, materials }
//   objects    per node with a mesh: { name, parent (the index of the nearest object above it, -1 for none), mesh, matrix
//              (column-major, from the space of the mesh to the space of the scene, y upwards) }
//   materials  per material: { name, color (r g b a, linear), rough, metal, texture (the index of its base colour picture or
//              -1), uv (which TEXCOORD it reads), normals (the index of its normal map or -1) and bumps (its scale), glow
//              (the light it gives of itself, r g b in linear light, times KHR_materials_emissive_strength) and glows (the
//              index of that picture or -1) }, and one more for a primitive without a material
//   images     as readGltf gives them
export async function readGltfObjects(bytes, opts = {}) {
  const { json, read, images } = await openGltf(bytes, opts);
  const materials = (json.materials || []).map((m, i) => {
    const p = m.pbrMetallicRoughness || {}, t = p.baseColorTexture;
    const src = (x) => (x ? json.textures?.[x.index]?.source ?? -1 : -1), nt = m.normalTexture, et = m.emissiveTexture;
    const strength = m.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1;
    return { name: m.name || `material ${i + 1}`, color: (p.baseColorFactor || [1, 1, 1, 1]).slice(0, 4), rough: p.roughnessFactor ?? 1, metal: p.metallicFactor ?? 1,
      texture: src(t), uv: t?.texCoord || 0,
      normals: src(nt), bumps: nt?.scale ?? 1, glow: (m.emissiveFactor || [0, 0, 0]).map((v) => v * strength), glows: src(et) };
  });
  const plain = materials.length;
  materials.push({ name: 'none', color: [1, 1, 1, 1], rough: 0.6, metal: 0, texture: -1, uv: 0, normals: -1, bumps: 1, glow: [0, 0, 0], glows: -1 });
  const meshes = new Map(); // index of the mesh in the file -> its triangles
  const meshOf = (k) => {
    if (meshes.has(k)) return meshes.get(k);
    const pos = [], nor = [], uv = [], col = [], idx = [], mat = [];
    let corners = 0;
    for (const prim of json.meshes[k].primitives || []) {
      const mode = prim.mode ?? 4;
      if (mode < 4 || prim.attributes?.POSITION === undefined) continue; // points and lines have no surface
      if (prim.extensions && UNREAD.some((e) => e in prim.extensions)) throw new Error('this model is compressed, which is not read yet: export it again without compression');
      const p = read(prim.attributes.POSITION), count = p.length / 3, m = materials[prim.material ?? plain] || materials[plain];
      const c = prim.attributes.COLOR_0 !== undefined ? read(prim.attributes.COLOR_0) : null, cn = c ? c.length / count : 0;
      const t = prim.attributes['TEXCOORD_' + m.uv] !== undefined ? read(prim.attributes['TEXCOORD_' + m.uv]) : null;
      const f = prim.attributes.NORMAL !== undefined ? read(prim.attributes.NORMAL) : null;
      for (let v = 0; v < count; v++) {
        pos.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
        nor.push(f ? f[v * 3] : 0, f ? f[v * 3 + 1] : 0, f ? f[v * 3 + 2] : 0);
        uv.push(t ? t[v * 2] : 0, t ? t[v * 2 + 1] : 0);
        col.push(c ? c[v * cn] : 1, c ? c[v * cn + 1] : 1, c ? c[v * cn + 2] : 1);
      }
      let list = prim.indices !== undefined ? Array.from(read(prim.indices)) : Array.from({ length: count }, (_, j) => j);
      if (mode === 5) list = list.slice(2).flatMap((_, j) => (j % 2 ? [list[j + 1], list[j], list[j + 2]] : [list[j], list[j + 1], list[j + 2]])); // a strip
      if (mode === 6) list = list.slice(2).flatMap((_, j) => [list[0], list[j + 1], list[j + 2]]); // a fan
      for (let j = 0; j + 2 < list.length; j += 3) { idx.push(list[j] + corners, list[j + 1] + corners, list[j + 2] + corners); mat.push(prim.material ?? plain); }
      corners += count;
    }
    const got = idx.length ? { corners: new Float32Array(pos), normals: new Float32Array(nor), uvs: new Float32Array(uv), colors: new Float32Array(col), indices: new Uint32Array(idx), materials: new Uint16Array(mat) } : null;
    meshes.set(k, got);
    return got;
  };
  const objects = [], order = []; // order: the meshes in the order they are first shown
  const scene = json.scenes?.[json.scene ?? 0];
  const roots = scene ? scene.nodes || [] : (json.nodes || []).map((_, i) => i).filter((i) => !(json.nodes || []).some((n) => (n.children || []).includes(i)));
  // (path: the names from the root down to it, also of the nodes without a mesh that hold it, so a group such as "door"
  // can be picked by its name. The walk goes depth first, so what a node holds are objects one after another.)
  const visit = (i, parent, above, seen, path) => {
    if (seen.has(i)) return;
    seen.add(i);
    const node = json.nodes[i], m = mul(parent, matrixOf(node)), here = node.name ? [...path, node.name] : path;
    let me = above;
    if (node.mesh !== undefined && meshOf(node.mesh)) {
      if (!order.includes(node.mesh)) order.push(node.mesh);
      me = objects.length;
      const name = node.name || json.meshes[node.mesh].name || `object ${objects.length + 1}`;
      objects.push({ name, parent: above, mesh: node.mesh, matrix: m, path: node.name ? here : [...here, name] });
    }
    for (const ch of node.children || []) visit(ch, m, me, seen, here);
  };
  const seen = new Set();
  for (const r of roots) visit(r, IDENTITY, -1, seen, []);
  if (!objects.length) throw new Error('this model has no triangles');
  return { meshes: order.map((k) => ({ index: k, ...meshes.get(k) })), objects: objects.map((o) => ({ ...o, mesh: order.indexOf(o.mesh) })), materials, images };
}
