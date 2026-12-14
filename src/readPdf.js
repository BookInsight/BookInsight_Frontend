export async function readPdf(file) {
  const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  GlobalWorkerOptions.workerSrc = workerUrl

  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    isEvalSupported: false,
  })

  try {
    const document = await task.promise
    const pages = []

    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const { items } = await page.getTextContent()
      const text = items.map((item) => {
        if (!('str' in item)) return ''
        return item.str + (item.hasEOL ? '\n' : ' ')
      }).join('')
      pages.push(text.trim())
      page.cleanup()
    }

    return { text: pages.join('\n\n').trim(), pageCount: document.numPages }
  } finally {
    await task.destroy()
  }
}
