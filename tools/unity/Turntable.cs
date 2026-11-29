// Copied into <project>/Assets/WebSpike/. Spins the avatar 20 deg/s; "?still" in the page URL (WebGL) holds it at 0 deg.
using UnityEngine;

public class Turntable : MonoBehaviour
{
    public float degreesPerSecond = 20f;

    void Start()
    {
#if UNITY_WEBGL && !UNITY_EDITOR
        if (Application.absoluteURL.Contains("still")) degreesPerSecond = 0f;
#endif
    }

    void Update()
    {
        transform.Rotate(0f, degreesPerSecond * Time.deltaTime, 0f, Space.World);
    }
}
