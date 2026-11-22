// Copied into <project>/Assets/Editor/WebSpike/ by `python tools/avatar.py build-webgl`.
// Builds one scene to WebGL with size-first settings. Args: -spikeScene Assets/...unity -spikeOut <dir>
#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor.SceneManagement;
using UnityEditor;
using UnityEditor.Build.Reporting;
using System.Linq;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class WebSpikeBuild
{
    static string Arg(string name)
    {
        var a = Environment.GetCommandLineArgs();
        for (int i = 0; i < a.Length - 1; i++) if (a[i] == name) return a[i + 1];
        throw new ArgumentException("missing " + name);
    }


    // WebGL cannot run lilToonMulti (tessellation / geometry pass => "all subshaders removed" => pink), so use the plain variant.
    // The PCSS4lilToon shaders zero the colour of any normal directional light (only lights with intensity <= 0.01 count, x100), so the
    // avatar is meant to be lit by its own SelfLight spot; an extra directional key light would only confuse the comparison.
    public static void Fix(Scene sc, bool swapMulti = true)
    {
        foreach (var go in sc.GetRootGameObjects().Where(g => g.name == "SpikeKeyLight").ToArray()) UnityEngine.Object.DestroyImmediate(go);
        var seen = new System.Collections.Generic.HashSet<Material>();
        foreach (var root in sc.GetRootGameObjects())
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
                foreach (var m in r.sharedMaterials)
                {
                    if (!m || !m.shader || !seen.Add(m)) continue;
                    var n = m.shader.name;
                    if (!swapMulti || !n.Contains("lilToonMulti")) continue;
                    var to = Shader.Find(n.Replace("lilToonMulti", "lilToon"));
                    Debug.Log("WebSpike: WebGL swap '" + m.name + "' " + n + " -> " + (to ? to.name : "(not found)"));
                    if (to) { m.shader = to; if (AssetDatabase.Contains(m)) EditorUtility.SetDirty(m); }
                }
    }

    public static void Run()
    {
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Brotli;
        PlayerSettings.WebGL.decompressionFallback = false;
        PlayerSettings.WebGL.dataCaching = true;
        PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.None;
        PlayerSettings.SetManagedStrippingLevel(BuildTargetGroup.WebGL, ManagedStrippingLevel.High);
        PlayerSettings.SetIl2CppCodeGeneration(UnityEditor.Build.NamedBuildTarget.WebGL, UnityEditor.Build.Il2CppCodeGeneration.OptimizeSize);
        PlayerSettings.colorSpace = ColorSpace.Linear; // VRChat is linear; gamma would change the look.
        PlayerSettings.WebGL.initialMemorySize = 512;
        PlayerSettings.WebGL.memoryGrowthMode = WebGLMemoryGrowthMode.Geometric;
        PlayerSettings.WebGL.maximumMemorySize = 2048;
        PlayerSettings.defaultWebScreenWidth = 360;   // hero mascot slot
        PlayerSettings.defaultWebScreenHeight = 520;

        var sc = EditorSceneManager.OpenScene(Arg("-spikeScene"), OpenSceneMode.Single);
        Fix(sc);
        AssetDatabase.SaveAssets();
        EditorSceneManager.SaveScene(sc);

        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
        {
            scenes = new[] { Arg("-spikeScene") },
            locationPathName = Arg("-spikeOut"),
            target = BuildTarget.WebGL,
            options = BuildOptions.None,
        });
        Debug.Log("WebSpike: " + report.summary.result + " " + report.summary.totalSize + " bytes");
        EditorApplication.Exit(report.summary.result == BuildResult.Succeeded ? 0 : 1);
    }

    // Renders Assets/WebSpike/Spike.unity with the turntable off to <out>/ref-unity.png (720x1040). Args: -spikeOut <dir>
    public static void Capture()
    {
        try
        {
            bool keepMulti = Array.IndexOf(Environment.GetCommandLineArgs(), "-spikeNoSwap") >= 0;
            Fix(EditorSceneManager.OpenScene("Assets/WebSpike/Spike.unity", OpenSceneMode.Single), !keepMulti);
            foreach (var t in UnityEngine.Object.FindObjectsOfType<Turntable>()) t.enabled = false;
            var cam = Camera.main;
            var rt = new RenderTexture(720, 1040, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.sRGB) { antiAliasing = 4 };
            cam.targetTexture = rt;
            cam.Render();
            RenderTexture.active = rt;
            var tex = new Texture2D(720, 1040, TextureFormat.RGB24, false, false);
            tex.ReadPixels(new Rect(0, 0, 720, 1040), 0, 0);
            tex.Apply();
            RenderTexture.active = null;
            var dir = Arg("-spikeOut");
            Directory.CreateDirectory(dir);
            File.WriteAllBytes(Path.Combine(dir, keepMulti ? "ref-unity-multi.png" : "ref-unity.png"), tex.EncodeToPNG());
            Debug.Log("WebSpike: capture written");
            EditorApplication.Exit(0);
        }
        catch (Exception e) { Debug.LogError("WebSpike capture failed: " + e); EditorApplication.Exit(1); }
    }
}
#endif
