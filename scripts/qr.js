// Erzeugt qr-code.svg (schwarz-weiß) für die Karte.
// Aufruf: npm run qr -- http://192.168.1.50:8080
import QRCode from 'qrcode'

const url = process.argv[2]
if (!url) {
  console.error('Bitte die Adresse angeben, z. B.: npm run qr -- http://192.168.1.50:8080')
  process.exit(1)
}
await QRCode.toFile('qr-code.svg', url, { type: 'svg', margin: 2, errorCorrectionLevel: 'M' })
console.log('qr-code.svg erstellt für', url)
