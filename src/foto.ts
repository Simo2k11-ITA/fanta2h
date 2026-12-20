// Prepara la foto profilo sul telefono: ritaglio quadrato al centro, 256×256, JPEG.
// Così il file pesa pochi KB e si carica al volo anche con la rete della scuola.

const LATO = 256

function apri(file: File): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      ok(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      ko(new Error('Non riesco ad aprire questa foto: provane un’altra'))
    }
    img.src = url
  })
}

export async function preparaFoto(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') && file.type !== '') throw new Error('Scegli una foto')
  const img = await apri(file)
  const w = img.naturalWidth
  const h = img.naturalHeight
  if (!w || !h) throw new Error('Non riesco ad aprire questa foto: provane un’altra')
  const lato = Math.min(w, h)
  const tela = document.createElement('canvas')
  tela.width = tela.height = LATO
  const c = tela.getContext('2d')
  if (!c) throw new Error('Il telefono non riesce a preparare la foto')
  c.imageSmoothingQuality = 'high'
  c.drawImage(img, (w - lato) / 2, (h - lato) / 2, lato, lato, 0, 0, LATO, LATO)
  return new Promise((ok, ko) =>
    tela.toBlob((b) => (b ? ok(b) : ko(new Error('Il telefono non riesce a preparare la foto'))), 'image/jpeg', 0.85),
  )
}
