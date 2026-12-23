import { useState } from 'react'

export function useBookDetails(receipt) {
  const [detailPending, setDetailPending] = useState(null)
  const [detailStatus, setDetailStatus] = useState(null)

  async function openBookDetails(isbn) {
    if (detailPending || !receipt) return
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    setDetailPending(isbn)
    setDetailStatus(null)
    try {
      const response = await fetch(receipt.status_url + 'books/' + isbn + '/detail-link', {
        headers: { Authorization: 'Bearer ' + receipt.analysis_token },
        signal: AbortSignal.timeout(15000),
      })
      if (response.status === 204) {
        tab?.close()
        setDetailStatus({ isbn, message: '카카오 책 검색에서 이 도서의 상세 페이지를 찾지 못했습니다.' })
        return
      }
      if (!response.ok) throw new Error('Book details are unavailable')
      const { url } = await response.json()
      if (tab) tab.location.replace(url)
      else setDetailStatus({ isbn, href: url, message: '도서 상세 페이지 열기' })
    } catch {
      tab?.close()
      setDetailStatus({ isbn, message: '도서 상세정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.' })
    } finally {
      setDetailPending(null)
    }
  }

  return { detailPending, detailStatus, openBookDetails }
}
