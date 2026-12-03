// ============================================================
//  LETRA DE LA CANCIÓN
// ============================================================
//  Formato LRC: [mm:ss.xx] texto de la línea
//  - El tiempo es cuándo empieza a escribirse esa línea.
//  - Si una línea empieza con "!", sale con efecto glitch.
//  - "@hack"   activa el modo hackeado (todo en verde).
//  - "@normal" lo vuelve a quitar.
//  - Si no pones tiempos, cada línea dura SEGUNDOS_POR_LINEA.
//
//  Truco para sacar los tiempos: busca "<nombre canción> lrc"
//  (por ejemplo en lrclib.net) y pega aquí el resultado.
//  El texto de abajo es solo una demo: bórralo y pon tu letra.
// ============================================================

window.CANCION = "cancion.mp3";       // archivo de audio en esta carpeta
window.TITULO = "lirik musik";        // texto de la barra de búsqueda
window.SEGUNDOS_POR_LINEA = 3.5;      // solo si la letra no lleva tiempos

window.LETRA = `
[00:01.00] compilando lo que siento
[00:04.50] cada linea que te escribo con el corazon
[00:08.00] se queda en el editor
[00:11.50] no hay error que apague este fuego
[00:15.00] ejecuto tu nombre en la noche
[00:18.50] @hack
[00:18.60] !el sistema ya no responde
[00:22.00] !todo vuelve a empezar
[00:25.50] @normal
[00:25.60] guardo el archivo y miro al cielo
`;
