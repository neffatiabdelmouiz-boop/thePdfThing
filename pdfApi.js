const http = require("http");
const fs = require("fs");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const Busboy = require("busboy");
const path = require("path");

const PORT = process.env.PORT || 3000;
const QR_DESTINATION = "https://example.com";

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (request.method === "GET" && url.pathname === "/") {
  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(fs.readFileSync(path.join(__dirname, "pdfHtml.html")));
  return;
}

  if (request.method === "GET" && url.pathname === "/profile.pdf") {
    try {
      const name = url.searchParams.get("name") || "Unnamed";
      const picturePath = "./picture.jpg";

      const qrImage = await QRCode.toDataURL(QR_DESTINATION);
      const qrData = Buffer.from(qrImage.split(",")[1], "base64");

      const pdf = new PDFDocument();
      response.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="profile.pdf"',
      });

      pdf.pipe(response);
      pdf.fontSize(24).text(name, 50, 50);
      pdf.image(picturePath, 50, 100, { fit: [200, 200] });
      pdf.image(qrData, 300, 100, { fit: [150, 150] });
      pdf.end();
    } catch (error) {
      console.error(error);
      response.writeHead(500, { "Content-Type": "text/plain" });
      response.end("Could not generate the PDF.");
    }
    return;
  }
 if (request.method === "POST" && url.pathname === "/profile.pdf") {
  let name = "";
  let picture = null;
  const chunks = [];

  const busboy = Busboy({ headers: request.headers });

  busboy.on("field", (fieldName, value) => {
    if (fieldName === "name") name = value;
  });

  busboy.on("file", (fieldName, file) => {
    if (fieldName !== "picture") {
      file.resume();
      return;
    }

    file.on("data", chunk => chunks.push(chunk));
    file.on("end", () => {
      picture = Buffer.concat(chunks);
    });
  });

  busboy.on("finish", async () => {
    if (!name || !picture) {
      response.writeHead(400, { "Content-Type": "text/plain" });
      response.end("Please provide a name and picture.");
      return;
    }

    try {
      const qrData = await QRCode.toBuffer(QR_DESTINATION);
      const pdf = new PDFDocument();

      response.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="profile.pdf"',
      });

      pdf.pipe(response);
      pdf.fontSize(24).text(name, 50, 50);
      pdf.image(picture, 50, 100, { fit: [200, 200] });
      pdf.image(qrData, 300, 100, { fit: [150, 150] });
      pdf.end();
    } catch (error) {
      console.error(error);
      response.writeHead(500, { "Content-Type": "text/plain" });
      response.end("Could not generate the PDF.");
    }
  });

  request.pipe(busboy);
  return;
}

  response.writeHead(404);
  response.end("Not found");
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});