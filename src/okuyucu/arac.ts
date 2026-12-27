// İsteğe bağlı büyük parçalar (PDF yazı tipleri, sayfa okuyucu). Vite bunları node_modules'tan
// arac/ altına koyar (vite.config.ts); ilk kullanımda iner, sonra internetsiz de çalışır.
const K = import.meta.env.BASE_URL + 'arac/'
export const ARAC = { pdf: `${K}pdf-${__PDFJS__}/`, ocr: `${K}ocr-${__OCR__}/` }
