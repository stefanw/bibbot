export default {
  preToParagraph: (htmlArr: string[]) => {
    return htmlArr.map((html) => {
      html = html.replace(/<pre[^>]+>/, '').replace(/<\/pre>/, '')
      // Remove ems (highlighting query)
      html = html.replace(/<em class="hlt1">/g, '').replace(/<\/em>/g, '')
      // Funny use of /// and // . for interviews for handelsblatt.com
      html = html.replace(/\/\/\//g, '\n\n<em>')
      html = html.replace(/\s+\/\/\s+\./g, '</em>\n\n')

      const doubleBreakCount = (html.match(/\n\n/g) || []).length
      let paragrahBreak = '\n\n'
      if (doubleBreakCount < 2) {
        paragrahBreak = '\n'
      }

      const parts = html.split(paragrahBreak)
      // Print editions carry cross-reference lines like "Fortsetzung" or
      // "Fortsetzung 36" as standalone paragraphs; drop them (verified
      // 2026-12-20 on a bernerzeitung.ch article via VÖBB/Genios).
      const isCrossRef = (part: string) =>
        /^Fortsetzung(\s+\d+)?\s*$/.test(
          part.replace(/<[^>]+>/g, '').trim(),
        )
      let content = `<p>${parts.filter((p) => !isCrossRef(p)).join('</p><p>')}</p>`
      // Replace empty paragraphs
      content = content.replace(/<p><\/p>/g, '')
      return content
    })
  },
}
