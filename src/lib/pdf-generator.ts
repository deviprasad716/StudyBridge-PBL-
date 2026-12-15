function escapePdfText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface PdfDocOptions {
  title: string;
  subject: string;
  department: string;
  semester: number;
  module: string;
  academicYear: string;
  fileType: string;
  uploaderName: string;
  sections: { heading: string; bullets: string[] }[];
}

export function generateStudyPdfBase64(opts: PdfDocOptions): { base64: string; byteSize: number } {
  const commands: string[] = [];

  commands.push('0.117 0.227 0.541 rg');
  commands.push('48 742 516 54 re f');
  commands.push('1 1 1 rg');
  commands.push('BT /F2 16 Tf 64 770 Td (' + escapePdfText('STUDYBRIDGE ACADEMIC ARCHIVE') + ') Tj ET');
  commands.push('BT /F1 10 Tf 64 754 Td (' + escapePdfText(`${opts.department} Department  |  Semester ${opts.semester}  |  ${opts.module}  |  AY ${opts.academicYear}`) + ') Tj ET');

  let y = 710;
  commands.push('0.059 0.09 0.165 rg');
  for (const line of wrapText(opts.title, 62)) {
    commands.push(`BT /F2 15 Tf 48 ${y} Td (${escapePdfText(line)}) Tj ET`);
    y -= 20;
  }

  y -= 4;
  commands.push('0.278 0.333 0.412 rg');
  commands.push(`BT /F1 10 Tf 48 ${y} Td (${escapePdfText(`Subject: ${opts.subject}   •   Type: ${opts.fileType}   •   Contributor: ${opts.uploaderName}`)}) Tj ET`);
  y -= 14;
  commands.push('0.886 0.91 0.941 RG 1 w 48 ' + y + ' m 564 ' + y + ' l S');
  y -= 24;

  for (const section of opts.sections) {
    if (y < 90) break;
    commands.push('0.117 0.227 0.541 rg');
    commands.push(`BT /F2 12 Tf 48 ${y} Td (${escapePdfText(section.heading)}) Tj ET`);
    y -= 18;
    commands.push('0.118 0.161 0.231 rg');
    for (const bullet of section.bullets) {
      const wrapped = wrapText(`- ${bullet}`, 82);
      for (const line of wrapped) {
        if (y < 72) break;
        commands.push(`BT /F1 10 Tf 56 ${y} Td (${escapePdfText(line)}) Tj ET`);
        y -= 14;
      }
      y -= 3;
    }
    y -= 10;
  }

  commands.push('0.58 0.639 0.722 rg');
  commands.push('BT /F1 8 Tf 48 36 Td (' + escapePdfText('StudyBridge — Bridge the Gap. Share the Knowledge. Generated demonstration academic PDF.') + ') Tj ET');

  const contentStream = commands.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const buf = Buffer.from(pdf, 'utf8');
  return { base64: buf.toString('base64'), byteSize: buf.length };
}
