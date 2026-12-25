// Builds a minimal but real .docx (a zip of XML files) so the repo needs no
// binary fixture. Entries are stored uncompressed.
import { crc32 } from "node:zlib";

function zip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;

  for (const [name, text] of Object.entries(files)) {
    const nameBytes = Buffer.from(name);
    const data = Buffer.from(text);

    // The fields shared by the local header and the central directory entry.
    const info = Buffer.alloc(26);
    info.writeUInt16LE(20, 0); // version needed
    info.writeUInt32LE(crc32(data), 10);
    info.writeUInt32LE(data.length, 14); // compressed size
    info.writeUInt32LE(data.length, 18); // real size
    info.writeUInt16LE(nameBytes.length, 22);

    const local = Buffer.concat([Buffer.from("PK\x03\x04"), info, nameBytes, data]);
    const entry = Buffer.alloc(46);
    entry.write("PK\x01\x02");
    entry.writeUInt16LE(20, 4); // version made by
    info.copy(entry, 6);
    entry.writeUInt32LE(offset, 42);

    locals.push(local);
    directory.push(entry, nameBytes);
    offset += local.length;
  }

  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06");
  end.writeUInt16LE(locals.length, 8);
  end.writeUInt16LE(locals.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}

/** A document with a heading, then a paragraph with bold and underlined runs. */
export function buildDocx(): Buffer {
  const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const pkg = "http://schemas.openxmlformats.org/package/2006";
  const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const run = (text: string, style = "") =>
    `<w:r><w:rPr>${style}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;

  return zip({
    "[Content_Types].xml": `<Types xmlns="${pkg}/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
    </Types>`,
    "_rels/.rels": `<Relationships xmlns="${pkg}/relationships">
      <Relationship Id="rId1" Type="${office}/officeDocument" Target="word/document.xml"/>
    </Relationships>`,
    "word/styles.xml": `<w:styles xmlns:w="${word}">
      <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>
    </w:styles>`,
    "word/_rels/document.xml.rels": `<Relationships xmlns="${pkg}/relationships">
      <Relationship Id="rId1" Type="${office}/styles" Target="styles.xml"/>
    </Relationships>`,
    "word/document.xml": `<w:document xmlns:w="${word}"><w:body>
      <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>${run("Quarterly plan")}</w:p>
      <w:p>${run("Ship ", "<w:b/>")}${run("soon", '<w:u w:val="single"/>')}</w:p>
    </w:body></w:document>`,
  });
}
