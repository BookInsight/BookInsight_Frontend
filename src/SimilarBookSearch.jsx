import { useState } from 'react'
import readImage from './assets/snowbook4.png'
import './SimilarBookSearch.css'

function SimilarBookSearch({ search, onEdit, onAnalyze, onViewReport, onRetry }) {
  const [category, setCategory] = useState('')
  const [year, setYear] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [selectionBusy, setSelectionBusy] = useState(false)
  const [selectionError, setSelectionError] = useState('')
  const [detailPending, setDetailPending] = useState(false)
  const [detailStatus, setDetailStatus] = useState(null)
  const locked = selectionBusy || search.reportRequested
  const activeSelection = search.reportRequested ? new Set(search.selectedIsbns) : selected
  const categories = [...new Set(search.books.map((book) => book.category).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'ko'))
  const yearOptions = [...new Set(search.books.map((book) => book.year).filter(Boolean))].sort((a, b) => a - b)
  const visible = search.books.filter((book) => (!category || book.category === category) && (!year || book.year >= Number(year)))
  const visibleSelected = visible.filter((book) => activeSelection.has(book.isbn)).length

  function updateSelection(books, checked) {
    setSelected((previous) => {
      const next = new Set(previous)
      for (const { isbn } of books) {
        if (checked) next.add(isbn)
        else next.delete(isbn)
      }
      return next
    })
  }

  async function submitSelection() {
    if (!selected.size || locked) return
    setSelectionBusy(true)
    setSelectionError('')
    try {
      await onAnalyze([...selected])
    } catch (error) {
      setSelectionError(error.name === 'TimeoutError' ? '응답이 지연됐습니다. 같은 선택으로 다시 시도해주세요.'
        : error.message || '보고서 요청을 접수하지 못했습니다.')
    } finally {
      setSelectionBusy(false)
    }
  }

  async function openBookDetails(isbn) {
    if (detailPending) return
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    setDetailPending(true)
    setDetailStatus(null)
    try {
      const receipt = search.receipt
      const response = await fetch(receipt.status_url + 'books/' + isbn + '/detail-link', {
        headers: { Authorization: 'Bearer ' + receipt.analysis_token },
        signal: AbortSignal.timeout(15000),
      })
      if (response.status === 204) {
        tab?.close()
        setDetailStatus({ message: '카카오 책 검색에서 이 도서의 상세 페이지를 찾지 못했습니다.' })
        return
      }
      if (!response.ok) throw new Error('Book details are unavailable')
      const { url } = await response.json()
      if (tab) tab.location.replace(url)
      else setDetailStatus({ href: url, message: '도서 상세 페이지 열기' })
    } catch {
      tab?.close()
      setDetailStatus({ message: '도서 상세정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.' })
    } finally {
      setDetailPending(false)
    }
  }

  return (
    <main className="main publishing-plan book-search">
      <header className="plan-topbar">
        <nav aria-label="주 메뉴"><a href="/">홈</a></nav>
      </header>
      <div className="plan-content">
        <div className="plan-heading">
          <h1>유사 도서 탐색</h1>
          <p>기획안이나 원고와 관련된 도서를 찾아 비교할 도서를 선택하세요.</p>
        </div>

        <section className="plan-card plan-row plan-banner" aria-labelledby="search-project-title">
          <div>
            <span className="plan-pill">내 출판 프로젝트</span>
            <h2 id="search-project-title">{search.title || '제목 미정'}</h2>
            {search.target && <p><strong>목표 독자</strong> {search.target}</p>}
            {search.purpose && <p><strong>출판 목적</strong> {search.purpose}</p>}
          </div>
          <div className="search-project-actions">
            <img src={readImage} width="112" height="100" alt="" />
            <a className="search-link" href="/publishing-plan" onClick={onEdit}>기획안 수정 <span aria-hidden="true">→</span></a>
          </div>
        </section>

        <section className="plan-card" aria-labelledby="search-results-title">
          <div className="plan-row">
            <div>
              <h2 id="search-results-title">비교할 도서를 선택하세요</h2>
              {search.message ? <p className="search-note" role="status">{search.message}</p> :
                <p>관련 후보 {search.books.length}권 중 {visible.length}권 표시</p>}
              {search.canRetryStatus && !search.reportRequested &&
                <button type="button" onClick={onRetry}>상태 다시 확인</button>}
              {selectionError && <p role="alert">{selectionError}</p>}
              {detailStatus && <p role="status">{detailStatus.href
                ? <a href={detailStatus.href} target="_blank" rel="noopener noreferrer">{detailStatus.message}</a>
                : detailStatus.message}</p>}
            </div>
            <div className="search-actions">
              <strong role="status">{activeSelection.size}권 선택</strong>
              <button className="plan-primary" type="button"
                disabled={selectionBusy || (!search.reportRequested && !selected.size)}
                onClick={search.reportRequested ? onViewReport : submitSelection}>
                {search.reportRequested ? '출간 검토 보고서 보기' : selectionBusy ? '분석 요청 중…' : '시장 분석 시작'} <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>

          {search.books.length > 0 && (
            <>
              <p className="search-note">대출 수요 비교에는 같은 기간 12개월이 관측된 선택 도서 3권 이상이 필요합니다.</p>
              <div className="search-filters">
                <label>
                  분류
                  <select value={category} onChange={(event) => setCategory(event.target.value)}>
                    <option value="">전체</option>
                    {categories.map((name) => <option key={name}>{name}</option>)}
                  </select>
                </label>
                <label>
                  출간연도
                  <select value={year} onChange={(event) => setYear(event.target.value)}>
                    <option value="">전체</option>
                    {yearOptions.map((option) => <option value={option} key={option}>{option}년 이후</option>)}
                  </select>
                </label>
                <button type="button" disabled={!selected.size || locked} onClick={() => setSelected(new Set())}>선택 초기화</button>
              </div>

              <div className="search-table-wrap">
                <table className="search-table" aria-label="유사 도서 검색 결과">
                  <thead>
                    <tr>
                      <th scope="col">
                        <input
                          type="checkbox"
                          aria-label="표시된 도서 전체 선택"
                          disabled={!visible.length || locked}
                          checked={visible.length > 0 && visibleSelected === visible.length}
                          ref={(input) => {
                            if (input) input.indeterminate = visibleSelected > 0 && visibleSelected < visible.length
                          }}
                          onChange={(event) => updateSelection(visible, event.target.checked)}
                        />
                      </th>
                      <th scope="col">도서명 / ISBN</th>
                      <th scope="col">출판사</th>
                      <th scope="col">출간연도</th>
                      <th scope="col">분류</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.length ? visible.map((book) => (
                      <tr key={book.isbn}>
                        <td>
                          <input type="checkbox" aria-label={`${book.title} 선택`} checked={activeSelection.has(book.isbn)} disabled={locked}
                            onChange={(event) => updateSelection([book], event.target.checked)} />
                        </td>
                        <td>
                          <div className="search-book">
                            <span className="search-cover" aria-hidden="true">
                              {book.cover?.startsWith('https://') && (
                                <img src={book.cover} loading="lazy" width="48" height="68" alt=""
                                  referrerPolicy="no-referrer" onError={(event) => { event.currentTarget.hidden = true }} />
                              )}
                            </span>
                            <div>
                              <button className="search-book-title" type="button" disabled={detailPending}
                                aria-label={book.title + ' 상세정보 (새 탭)'} onClick={() => void openBookDetails(book.isbn)}>
                                {book.title}
                              </button><br />
                              <small>{[book.isbn, book.sources].filter(Boolean).join(' · ')}</small>
                              {book.description && <p className="search-book-description">{book.description}</p>}
                            </div>
                          </div>
                        </td>
                        <td>{book.publisher || '—'}</td>
                        <td>{book.year ?? '—'}</td>
                        <td>{book.category || '—'}</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={5}>필터 조건에 맞는 도서가 없습니다.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}

export default SimilarBookSearch
