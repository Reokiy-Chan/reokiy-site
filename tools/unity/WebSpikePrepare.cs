// Copied into <project>/Assets/Editor/WebSpike/. Batchmode entry: WebSpikePrepare.Run
// Opens Assets/scene.unity, bakes + strips a clone of the Airi avatar, writes Assets/WebSpike/Spike.unity,
// camera.json and materials.json under -spikeOut (default: E:/linktree/docs/avatar-spike).
#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.Rendering;

public static class WebSpikePrepare
{
    const string SpikeScene = "Assets/WebSpike/Spike.unity";

    static string Arg(string name, string def)
    {
        var a = Environment.GetCommandLineArgs();
        for (int i = 0; i < a.Length - 1; i++) if (a[i] == name) return a[i + 1];
        return def;
    }
    public static string OutDir() { var d = Arg("-spikeOut", "E:/linktree/docs/avatar-spike"); Directory.CreateDirectory(d); return d; }

    static string Path_(Transform t) { var s = t.name; while (t.parent) { t = t.parent; s = t.name + "/" + s; } return s; }

    public static void Run()
    {
        try { RunInner(); EditorApplication.Exit(0); }
        catch (Exception e) { Debug.LogError("WebSpikePrepare failed: " + e); EditorApplication.Exit(1); }
    }

    static void RunInner()
    {
        var scene = EditorSceneManager.OpenScene("Assets/scene.unity", OpenSceneMode.Single);
        // 1. find avatar root
        var candidates = new List<GameObject>();
        foreach (var root in scene.GetRootGameObjects())
            foreach (var mb in root.GetComponentsInChildren<MonoBehaviour>(true))
                if (mb != null && mb.GetType().Name == "VRCAvatarDescriptor") candidates.Add(mb.gameObject);
        foreach (var c in candidates) Debug.Log($"WebSpike: avatar candidate '{c.name}' active={c.activeInHierarchy} path={Path_(c.transform)}");
        var avatar = candidates.FirstOrDefault(c => c.name.Contains("Airi") && c.activeInHierarchy)
                  ?? candidates.FirstOrDefault(c => c.activeInHierarchy)
                  ?? candidates.FirstOrDefault();
        if (avatar == null) throw new Exception("no VRCAvatarDescriptor in scene");
        Debug.Log("WebSpike: using avatar " + avatar.name);

        var clone = UnityEngine.Object.Instantiate(avatar);
        clone.name = "Airi_Baked";
        clone.SetActive(true);
        clone.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);

        // 2. bake (NDMF / Modular Avatar)
        string bake = "none";
        try
        {
            var t = AppDomain.CurrentDomain.GetAssemblies().SelectMany(a => { try { return a.GetTypes(); } catch { return new Type[0]; } })
                .FirstOrDefault(x => x.FullName == "nadena.dev.ndmf.AvatarProcessor");
            var m = t?.GetMethod("ProcessAvatar", BindingFlags.Public | BindingFlags.Static, null, new[] { typeof(GameObject) }, null);
            if (m != null) { m.Invoke(null, new object[] { clone }); bake = "nadena.dev.ndmf.AvatarProcessor.ProcessAvatar"; }
            else Debug.LogWarning("WebSpike: NDMF AvatarProcessor.ProcessAvatar not found");
        }
        catch (Exception e) { Debug.LogError("WebSpike: NDMF bake failed: " + (e.InnerException ?? e)); }
        Debug.Log("WebSpike: bake method = " + bake);

        // humanoid reference points before stripping the Animator
        float headTop = 1.55f, kneeY = 0.5f;
        var anim = clone.GetComponent<Animator>();
        if (anim && anim.avatar && anim.avatar.isHuman)
        {
            var head = anim.GetBoneTransform(HumanBodyBones.Head); var knee = anim.GetBoneTransform(HumanBodyBones.LeftLowerLeg);
            if (head) headTop = head.position.y + 0.22f;
            if (knee) kneeY = knee.position.y;
        }
        else Debug.LogWarning("WebSpike: no humanoid animator after bake; using default framing");

        // 3. strip: inactive objects (default-off outfits), non-Unity components, animators
        int removedGo = 0;
        foreach (var tr in clone.GetComponentsInChildren<Transform>(true).Where(x => x != clone.transform && !x.gameObject.activeSelf).ToArray())
            if (tr && !tr.GetComponentsInChildren<Light>(true).Any()) { UnityEngine.Object.DestroyImmediate(tr.gameObject); removedGo++; }
        Debug.Log($"WebSpike: removed {removedGo} inactive objects");
        var removed = new Dictionary<string, int>();
        for (int pass = 0; pass < 4; pass++)
            foreach (var c in clone.GetComponentsInChildren<Component>(true))
            {
                if (c == null || c is Transform) continue;
                var ty = c.GetType();
                bool nonUnity = ty.Namespace == null || !ty.Namespace.StartsWith("UnityEngine");
                if (nonUnity || c is Animator)
                {
                    var key = ty.FullName;
                    try { UnityEngine.Object.DestroyImmediate(c); removed[key] = (removed.ContainsKey(key) ? removed[key] : 0) + 1; } catch { }
                }
            }
        foreach (var kv in removed.OrderByDescending(k => k.Value)) Debug.Log($"WebSpike: stripped {kv.Value} x {kv.Key}");

        // 4b. prune what is not part of the look: SPS/NSFW plug, nameplate, UI, gizmo spheres, particles, non-PCSS lights.
        // Renderers are removed as components (not objects) because the PCSS lights sit under gizmo spheres.
        int prunedR = 0;
        var dropNames = new HashSet<string> { "Dildo", "Nameplate lil Fury", "UI" };
        foreach (var r in clone.GetComponentsInChildren<Renderer>(true))
        {
            bool drop = r is ParticleSystemRenderer || r is TrailRenderer || r is LineRenderer || dropNames.Contains(r.name);
            foreach (var mt in r.sharedMaterials)
                if (mt && mt.shader && (mt.shader.name == "Standard" || mt.shader.name.Contains("Particles") || mt.shader.name == "VRChat/Mobile/Toon Standard")) drop = true;
            if (!drop) continue;
            var go = r.gameObject;
            Debug.Log("WebSpike: prune renderer " + Path_(go.transform));
            UnityEngine.Object.DestroyImmediate(r);
            var mf = go.GetComponent<MeshFilter>(); if (mf) UnityEngine.Object.DestroyImmediate(mf);
            var ps = go.GetComponent<ParticleSystem>(); if (ps) UnityEngine.Object.DestroyImmediate(ps);
            prunedR++;
        }
        foreach (var l in clone.GetComponentsInChildren<Light>(true))
        {
            var pth = Path_(l.transform);
            if (!pth.Contains("/SelfLight/") && !pth.Contains("/OptionalLight/")) { Debug.Log("WebSpike: prune light " + pth); UnityEngine.Object.DestroyImmediate(l); }
        }
        Debug.Log("WebSpike: pruned renderers = " + prunedR);

        // 5. tessellation -> plain lts
        int swaps = 0;
        var mats = new List<Material>();
        foreach (var r in clone.GetComponentsInChildren<Renderer>(true))
            foreach (var mat in r.sharedMaterials) if (mat && !mats.Contains(mat)) mats.Add(mat);
        foreach (var mat in mats)
        {
            if (mat.shader && mat.shader.name.Contains("Tessellation"))
            {
                var to = Shader.Find(mat.shader.name.Replace("Tessellation/", "").Replace("Tessellation", ""));
                Debug.Log($"WebSpike: swap '{mat.name}' {mat.shader.name} -> {(to ? to.name : "(not found)")}");
                if (to) { mat.shader = to; swaps++; if (AssetDatabase.Contains(mat)) EditorUtility.SetDirty(mat); }
            }
        }
        Debug.Log("WebSpike: tess swaps = " + swaps);
        var census = mats.GroupBy(m => m.shader ? m.shader.name : "(null)").OrderByDescending(g => g.Count());
        foreach (var g in census) Debug.Log($"WebSpike: shader census {g.Count()} x {g.Key}");

        // 6. materials.json
        DumpMaterials(clone, mats, null, "materials.json");

        // 4. scene
        AssetDatabase.SaveAssets();
        var spike = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Additive);
        SceneManager.MoveGameObjectToScene(clone, spike);
        EditorSceneManager.CloseScene(scene, true);
        SceneManager.SetActiveScene(spike);

        // keep the PCSS lights that came with the avatar; report them
        var lights = clone.GetComponentsInChildren<Light>(true);
        foreach (var l in lights) Debug.Log($"WebSpike: avatar light '{Path_(l.transform)}' type={l.type} intensity={l.intensity} shadows={l.shadows} cookie={(l.cookie ? l.cookie.name : "-")} enabled={l.enabled}");
        // No extra directional light: PCSS4lilToon zeroes normal directional light colour; the avatar's own SelfLight spot is the key light.
        RenderSettings.ambientMode = AmbientMode.Flat;
        RenderSettings.ambientLight = new Color(0.55f, 0.55f, 0.58f);
        RenderSettings.skybox = null;

        // camera: head to knees, 720x1040 (hero slot 360x520 @2x)
        float fov = 20f, aspect = 360f / 520f;
        float cy = (headTop + kneeY) * 0.5f, h = (headTop - kneeY) * 1.12f;
        float dist = h * 0.5f / Mathf.Tan(fov * 0.5f * Mathf.Deg2Rad);
        var camGo = new GameObject("SpikeCamera");
        var cam = camGo.AddComponent<Camera>();
        cam.fieldOfView = fov; cam.nearClipPlane = 0.1f; cam.farClipPlane = 50f;
        cam.clearFlags = CameraClearFlags.SolidColor;
        ColorUtility.TryParseHtmlString("#16131a", out var bg); cam.backgroundColor = bg;
        camGo.transform.position = new Vector3(0f, cy, dist);
        camGo.transform.rotation = Quaternion.Euler(0f, 180f, 0f);
        camGo.tag = "MainCamera";
        var p = camGo.transform.position; var q = camGo.transform.rotation; var eul = q.eulerAngles;
        File.WriteAllText(Path.Combine(OutDir(), "camera.json"),
            "{\n" +
            $"  \"position\": [{F(p.x)}, {F(p.y)}, {F(p.z)}],\n" +
            $"  \"rotationEuler\": [{F(eul.x)}, {F(eul.y)}, {F(eul.z)}],\n" +
            $"  \"rotationQuat\": [{F(q.x)}, {F(q.y)}, {F(q.z)}, {F(q.w)}],\n" +
            $"  \"lookAt\": [0, {F(cy)}, 0],\n" +
            $"  \"verticalFovDeg\": {F(fov)}, \"aspect\": {F(aspect)}, \"near\": 0.1, \"far\": 50,\n" +
            $"  \"resolution\": [720, 1040], \"cssSize\": [360, 520], \"clearColor\": \"#16131a\",\n" +
            $"  \"headTopY\": {F(headTop)}, \"kneeY\": {F(kneeY)},\n" +
            $"  \"ambient\": [0.55, 0.55, 0.58], \"colorSpace\": \"{PlayerSettings.colorSpace}\"\n" +
            "}\n");

        clone.AddComponent<Turntable>();

        Directory.CreateDirectory("Assets/WebSpike");
        EditorSceneManager.SaveScene(spike, SpikeScene);
        Debug.Log("WebSpike: saved " + SpikeScene);
    }

    static string F(float v) => v.ToString("0.#####", System.Globalization.CultureInfo.InvariantCulture);

    static string J(string s) => "\"" + (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", " ") + "\"";

    static void DumpMaterials(GameObject root, List<Material> mats, Func<Texture, string> texMap, string fileName)
    {
        var users = new Dictionary<Material, List<string>>();
        foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            foreach (var m in r.sharedMaterials) if (m) { if (!users.ContainsKey(m)) users[m] = new List<string>(); users[m].Add(r.name); }
        var sb = new StringBuilder("[\n");
        bool firstM = true;
        foreach (var m in mats)
        {
            if (!firstM) sb.Append(",\n");
            firstM = false;
            var sh = m.shader;
            sb.Append("{\"name\":" + J(m.name) + ",\"shader\":" + J(sh ? sh.name : "") + ",\"renderQueue\":" + m.renderQueue +
                      ",\"keywords\":[" + string.Join(",", m.shaderKeywords.Select(J)) + "],\"renderers\":[" +
                      string.Join(",", (users.ContainsKey(m) ? users[m] : new List<string>()).Distinct().Select(J)) + "],\"props\":{");
            if (sh)
            {
                bool first = true;
                for (int i = 0; i < sh.GetPropertyCount(); i++)
                {
                    var n = sh.GetPropertyName(i); string v = null;
                    switch (sh.GetPropertyType(i))
                    {
                        case ShaderPropertyType.Float: case ShaderPropertyType.Range: v = F(m.GetFloat(n)); break;
                        case ShaderPropertyType.Int: v = m.GetInteger(n).ToString(); break;
                        case ShaderPropertyType.Color: { var c = m.GetColor(n); v = $"[{F(c.r)},{F(c.g)},{F(c.b)},{F(c.a)}]"; break; }
                        case ShaderPropertyType.Vector: { var c = m.GetVector(n); v = $"[{F(c.x)},{F(c.y)},{F(c.z)},{F(c.w)}]"; break; }
                        case ShaderPropertyType.Texture:
                            { var t = m.GetTexture(n); if (t) v = "{\"tex\":" + J(texMap != null ? texMap(t) : AssetDatabase.GetAssetPath(t)) + ",\"scale\":[" + F(m.GetTextureScale(n).x) + "," + F(m.GetTextureScale(n).y) + "],\"offset\":[" + F(m.GetTextureOffset(n).x) + "," + F(m.GetTextureOffset(n).y) + "]}"; break; }
                    }
                    if (v == null) continue;
                    if (!first) sb.Append(",");
                    first = false;
                    sb.Append(J(n) + ":" + v);
                }
            }
            sb.Append("}}");
        }
        sb.Append("\n]\n");
        File.WriteAllText(Path.Combine(OutDir(), fileName), sb.ToString());
        Debug.Log("WebSpike: " + fileName + " written, " + mats.Count + " materials");
    }

    // ---- minimal GLB exporter (no UniGLTF / FBX Exporter in the project). Rest pose, static, world space, x mirrored for glTF. ----
    public static void ExportGlb()
    {
        try { ExportGlbInner(); EditorApplication.Exit(0); }
        catch (Exception e) { Debug.LogError("WebSpike ExportGlb failed: " + e); EditorApplication.Exit(1); }
    }

    static readonly Dictionary<string, string> texCache = new Dictionary<string, string>();

    static string ExportTex(Texture t, string dir)
    {
        if (t == null || t.dimension != UnityEngine.Rendering.TextureDimension.Tex2D) return "";
        var key = AssetDatabase.GetAssetPath(t) + "#" + t.name + "#" + t.GetInstanceID();
        if (texCache.TryGetValue(key, out var f)) return f;
        var safe = new string(t.name.Select(c => char.IsLetterOrDigit(c) && c < 128 ? c : '_').ToArray());
        var name = safe + "_" + (t.GetInstanceID() & 0xFFFFF) + ".png";
        int w = Mathf.Min(t.width, 1024), h = Mathf.Min(t.height, 1024);
        bool srgb = UnityEngine.Experimental.Rendering.GraphicsFormatUtility.IsSRGBFormat(t.graphicsFormat);
        var rt = RenderTexture.GetTemporary(w, h, 0, RenderTextureFormat.ARGB32, srgb ? RenderTextureReadWrite.sRGB : RenderTextureReadWrite.Linear);
        Graphics.Blit(t, rt);
        var prev = RenderTexture.active; RenderTexture.active = rt;
        var tex = new Texture2D(w, h, TextureFormat.RGBA32, false, !srgb);
        tex.ReadPixels(new Rect(0, 0, w, h), 0, 0); tex.Apply();
        RenderTexture.active = prev; RenderTexture.ReleaseTemporary(rt);
        File.WriteAllBytes(Path.Combine(dir, name), tex.EncodeToPNG());
        UnityEngine.Object.DestroyImmediate(tex);
        texCache[key] = "tex/" + name;
        return "tex/" + name;
    }

    static void ExportGlbInner()
    {
        EditorSceneManager.OpenScene(SpikeScene, OpenSceneMode.Single);
        var root = GameObject.Find("Airi_Baked");
        var outDir = Path.Combine(OutDir(), "three"); var texDir = Path.Combine(outDir, "tex");
        Directory.CreateDirectory(texDir);

        var bin = new MemoryStream(); var bw = new BinaryWriter(bin);
        var views = new List<string>(); var accs = new List<string>();
        Func<byte[], int, int> View = (data, target) =>
        {
            while (bin.Length % 4 != 0) bw.Write((byte)0);
            long off = bin.Length; bw.Write(data);
            views.Add("{\"buffer\":0,\"byteOffset\":" + off + ",\"byteLength\":" + data.Length + ",\"target\":" + target + "}");
            return views.Count - 1;
        };
        Func<int, int, int, string, string, int> Acc = (view, comp, count, type, minmax) =>
        {
            accs.Add("{\"bufferView\":" + view + ",\"componentType\":" + comp + ",\"count\":" + count + ",\"type\":\"" + type + "\"" + minmax + "}");
            return accs.Count - 1;
        };
        Func<float[], byte[]> Bytes = a => { var b = new byte[a.Length * 4]; Buffer.BlockCopy(a, 0, b, 0, b.Length); return b; };
        Func<int[], byte[]> BytesI = a => { var b = new byte[a.Length * 4]; Buffer.BlockCopy(a, 0, b, 0, b.Length); return b; };

        var matIndex = new Dictionary<Material, int>(); var matList = new List<Material>();
        var meshesJson = new List<string>(); var nodesJson = new List<string>();
        int totalTris = 0, totalVerts = 0;

        foreach (var r in root.GetComponentsInChildren<Renderer>(false))
        {
            if (!r.enabled) continue;
            Mesh mesh; Matrix4x4 toWorld; Mesh tmp = null;
            if (r is SkinnedMeshRenderer smr)
            {
                if (!smr.sharedMesh) continue;
                tmp = new Mesh(); smr.BakeMesh(tmp, true); mesh = tmp;
                toWorld = Matrix4x4.TRS(smr.transform.position, smr.transform.rotation, Vector3.one);
            }
            else
            {
                var mf = r.GetComponent<MeshFilter>(); if (!mf || !mf.sharedMesh) continue;
                mesh = mf.sharedMesh; toWorld = r.transform.localToWorldMatrix;
            }
            int vc = mesh.vertexCount; if (vc == 0) continue;
            var vs = mesh.vertices; var ns = mesh.normals; var uv = mesh.uv;
            var pos = new float[vc * 3]; var nor = new float[vc * 3]; var uvs = new float[vc * 2];
            Vector3 mn = new Vector3(1e9f, 1e9f, 1e9f), mx = -mn;
            for (int i = 0; i < vc; i++)
            {
                var w = toWorld.MultiplyPoint3x4(vs[i]); w.x = -w.x;
                pos[i * 3] = w.x; pos[i * 3 + 1] = w.y; pos[i * 3 + 2] = w.z;
                mn = Vector3.Min(mn, w); mx = Vector3.Max(mx, w);
                if (ns.Length == vc) { var nw = toWorld.MultiplyVector(ns[i]).normalized; nor[i * 3] = -nw.x; nor[i * 3 + 1] = nw.y; nor[i * 3 + 2] = nw.z; }
                if (uv.Length == vc) { uvs[i * 2] = uv[i].x; uvs[i * 2 + 1] = 1f - uv[i].y; }
            }
            int vPos = Acc(View(Bytes(pos), 34962), 5126, vc, "VEC3", ",\"min\":[" + F(mn.x) + "," + F(mn.y) + "," + F(mn.z) + "],\"max\":[" + F(mx.x) + "," + F(mx.y) + "," + F(mx.z) + "]");
            int vNor = Acc(View(Bytes(nor), 34962), 5126, vc, "VEC3", "");
            int vUv = Acc(View(Bytes(uvs), 34962), 5126, vc, "VEC2", "");
            var prims = new List<string>();
            var mats = r.sharedMaterials;
            for (int sm = 0; sm < mesh.subMeshCount && sm < mats.Length; sm++)
            {
                if (!mats[sm] || mesh.GetTopology(sm) != MeshTopology.Triangles) continue;
                var idx = mesh.GetIndices(sm);
                for (int i = 0; i + 2 < idx.Length; i += 3) { var t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
                if (!matIndex.ContainsKey(mats[sm])) { matIndex[mats[sm]] = matList.Count; matList.Add(mats[sm]); }
                int vi = Acc(View(BytesI(idx), 34963), 5125, idx.Length, "SCALAR", "");
                prims.Add("{\"attributes\":{\"POSITION\":" + vPos + ",\"NORMAL\":" + vNor + ",\"TEXCOORD_0\":" + vUv + "},\"indices\":" + vi + ",\"material\":" + matIndex[mats[sm]] + "}");
                totalTris += idx.Length / 3;
            }
            if (tmp) UnityEngine.Object.DestroyImmediate(tmp);
            if (prims.Count == 0) continue;
            totalVerts += vc;
            nodesJson.Add("{\"mesh\":" + meshesJson.Count + ",\"name\":" + J(r.name) + "}");
            meshesJson.Add("{\"name\":" + J(r.name) + ",\"primitives\":[" + string.Join(",", prims) + "]}");
        }
        while (bin.Length % 4 != 0) bw.Write((byte)0);

        var json = "{\"asset\":{\"version\":\"2.0\",\"generator\":\"WebSpikePrepare\"},\"scene\":0,\"scenes\":[{\"nodes\":[" +
            string.Join(",", Enumerable.Range(0, nodesJson.Count).Select(i => i.ToString()).ToArray()) + "]}],\"nodes\":[" + string.Join(",", nodesJson) +
            "],\"meshes\":[" + string.Join(",", meshesJson) + "],\"materials\":[" + string.Join(",", matList.Select(m => "{\"name\":" + J(m.name) + "}").ToArray()) +
            "],\"accessors\":[" + string.Join(",", accs) + "],\"bufferViews\":[" + string.Join(",", views) + "],\"buffers\":[{\"byteLength\":" + bin.Length + "}]}";
        var jb = Encoding.UTF8.GetBytes(json);
        int jpad = (4 - jb.Length % 4) % 4;
        var binBytes = bin.ToArray();
        using (var fs = File.Create(Path.Combine(outDir, "airi.glb")))
        using (var w = new BinaryWriter(fs))
        {
            w.Write(0x46546C67); w.Write(2); w.Write(12 + 8 + jb.Length + jpad + 8 + binBytes.Length);
            w.Write(jb.Length + jpad); w.Write(0x4E4F534A); w.Write(jb); for (int i = 0; i < jpad; i++) w.Write((byte)0x20);
            w.Write(binBytes.Length); w.Write(0x004E4942); w.Write(binBytes);
        }
        Debug.Log("WebSpike: airi.glb written, " + meshesJson.Count + " meshes, " + totalVerts + " verts, " + totalTris + " tris, " + matList.Count + " materials");

        // dependency closure of the spike scene, for `avatar.py extract` (the VRChat SDK cannot be built for WebGL, so the WebGL build
        // happens in a clean project that only contains what the scene needs)
        var deps = AssetDatabase.GetDependencies(SpikeScene, true).Where(d => !d.EndsWith(".cs")).ToArray();
        File.WriteAllLines(Path.Combine(OutDir(), "deps.txt"), deps);
        Debug.Log("WebSpike: deps.txt " + deps.Length + " assets");

        // lilToon props + exported textures for the three.js material
        DumpMaterials(root, matList, t => ExportTex(t, texDir), Path.Combine("three", "mats.json"));
    }
}
#endif
