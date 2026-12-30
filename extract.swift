import Foundation
import Vision
import PDFKit
func read(_ cg: CGImage) throws {
 let req=VNRecognizeTextRequest()
 req.recognitionLanguages=["zh-Hans","en-US"]
 req.recognitionLevel = .accurate
 try VNImageRequestHandler(cgImage:cg).perform([req])
 for item in req.results ?? [] {print(item.topCandidates(1).first?.string ?? "")}
}
let data=FileHandle.standardInput.readDataToEndOfFile()
if data.starts(with: Data("%PDF".utf8)), let pdf=PDFDocument(data:data) {
 for i in 0..<min(3,pdf.pageCount) {
  guard let page=pdf.page(at:i) else {continue}
  if let s=page.string,s.count>20 {print(s)} else if let cg=page.thumbnail(of:NSSize(width:1400,height:1900),for:.mediaBox).cgImage(forProposedRect:nil,context:nil,hints:nil){try read(cg)}
 }
} else if let cg=NSImage(data:data)?.cgImage(forProposedRect:nil,context:nil,hints:nil){try read(cg)}
