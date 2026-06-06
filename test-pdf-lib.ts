import { PDFDocument, PDFName, PDFDict, PDFStream, PDFArray } from 'pdf-lib';

async function test() {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage();
  const stream = pdfDoc.context.flateStream(new Uint8Array(0));
  console.log("PDFStream inherits from PDFDict?", stream instanceof PDFDict);
}
test();
