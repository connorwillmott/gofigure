import Foundation
import PDFKit
import AppKit
let args=CommandLine.arguments
let url=URL(fileURLWithPath:args[1])
guard let doc=PDFDocument(url:url)else{fatalError("No PDF")}
var output=""
for i in 0..<doc.pageCount{guard let page=doc.page(at:i)else{continue};let text=page.string ?? "";output += "\nPAGE \(i+1)\n"+text
 if text.contains("central cornea has no blood vessels"){
  let image=page.thumbnail(of:NSSize(width:1000,height:1400),for:.mediaBox)
  let data=NSBitmapImageRep(data:image.tiffRepresentation!)!.representation(using:.png,properties:[:])!
  try data.write(to:URL(fileURLWithPath:args[3]))
 }
}
try output.write(toFile:args[2],atomically:true,encoding:.utf8)
