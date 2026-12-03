// ============================================================
//  CONEXIÓN CON SPOTIFY
// ============================================================
//  1. Entra en https://developer.spotify.com/dashboard y crea una app.
//  2. En "Redirect URIs" pon exactamente:  http://127.0.0.1:5500/
//  3. Marca "Web API", guarda y copia el "Client ID" en config.local.js:
//       window.SPOTIFY_CLIENT_ID = "tu-client-id";
//     (config.local.js no se sube a GitHub; si no existe, créalo.)
//  4. En VS Code: clic derecho en index.html > "Open with Live Server"
//     (o en la terminal: .\correr.bat)
//
//  Si lo dejas vacío, la página usa cancion.mp3 + letra.js.
// ============================================================
window.SPOTIFY_CLIENT_ID = "";
