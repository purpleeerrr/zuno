import PDFKit
let doc=PDFDocument(url:URL(fileURLWithPath:"private/outline.pdf"))!
for i in 20...148 {
 let p=doc.page(at:i)!, s=p.string! as NSString, b=p.bounds(for:.mediaBox)
 for j in 0..<min(s.length,p.numberOfCharacters) {
 let c=s.substring(with:NSRange(location:j,length:1))
 if c.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty {continue}
 guard let r=p.selection(for:NSRange(location:j,length:1))?.bounds(for:p) else {continue}
 print(i+1,Int((r.midX-b.minX)*790/b.width),Int((b.maxY-r.midY)*1083/b.height),c)
 }
}
