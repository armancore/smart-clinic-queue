const PDFDocument = require('pdfkit');

// Makes the PDF slip of one appointment.
// shortcut: this font only has English letters, add a Nepali font file if names are written in Nepali
function makeSlip(appointment) {
  const pdf = new PDFDocument({ size: 'A5', margin: 40 });

  pdf.fontSize(20).text('Smart Clinic Queue', { align: 'center' });
  pdf.fontSize(12).text('Appointment slip', { align: 'center' });
  pdf.moveDown(2);

  pdf.fontSize(12).text('Token number', { align: 'center' });
  pdf.fontSize(60).text(String(appointment.token), { align: 'center' });
  pdf.moveDown(0.5);

  pdf.fontSize(12);
  pdf.text(`Patient: ${appointment.patient_name}`);
  pdf.text(`Doctor: ${appointment.doctor_name}`);
  pdf.text(`Speciality: ${appointment.speciality}`);
  pdf.text(`Date: ${appointment.date}`);
  pdf.text(`Time: ${appointment.start_time} to ${appointment.end_time}`);
  pdf.moveDown(2);

  pdf.fontSize(10).text('Please check in at the reception desk when you arrive.');

  pdf.end();
  return pdf;
}

module.exports = { makeSlip };
