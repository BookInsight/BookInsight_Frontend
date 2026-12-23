import LoanTrendChart from './LoanTrendChart.jsx'
import { useBookDetails } from './useBookDetails.js'
import './MarketReport.css'

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const sourceNames = {
  DATA4LIBRARY: '도서관정보나루',
  KAKAO_BOOK: '카카오 책 검색',
  NLK_ISBN: '국립중앙도서관 ISBN 서지',
  WIKIBOOK: '위키북스',
}
const demandLabels = {
  above_reference: '선택한 책은 비슷한 책보다 더 많이 빌려졌어요',
  at_reference: '선택한 책과 비슷한 책의 대출 건수가 같았어요',
  below_reference: '선택한 책은 비슷한 책보다 덜 빌려졌어요',
  insufficient_data: '대출 건수를 비교할 자료가 부족해요',
}
const referenceLabels = {
  SQL_DATA_ANALYSIS: 'SQL·데이터 분석',
  GENERATIVE_AI: '생성형 AI 활용',
}
const differenceLabels = {
  phrase_found: '공개 자료에서 기획안의 차별점 문구가 확인됐습니다.',
  phrase_not_found: '확보한 소개·목차에서 차별점 문구를 찾지 못했습니다.',
  unavailable: '차별점을 비교할 소개·목차가 없습니다.',
}
const differenceBadges = {
  phrase_found: '차별점 문구 확인',
  phrase_not_found: '차별점 문구 미확인',
  unavailable: '비교 자료 없음',
}
const publicationColors = [
  '#3455db', '#0f81b3', '#08766a', '#7544a8', '#b55529', '#a83868',
  '#536c28', '#52607d', '#ad780e', '#5145a0', '#b4474c', '#6e523f',
]
const suggestionFocus = /실제 사례(?:나 결과물)?|한 쪽 분량의 샘플|실습 결과물|책을 읽고 완성할 일|대표 사례|목표 독자|실습 과제|완성할 결과물|결과물/
const unit = (value, suffix) => value == null ? '자료 없음' : `${number.format(value)}${suffix}`

function Evidence({ evidence, citation }) {
  if (!evidence) return null
  const date = evidence.observed_at?.slice(0, 10)
  const isCitation = citation?.quote === evidence.quote &&
    citation?.field === evidence.field && citation?.source === evidence.source
  return (
    <blockquote className="market-evidence">
      <small>{isCitation && 'AI 요약 출처 · '}{evidence.field === 'toc' ? '목차' : '책소개'} 발췌
        {' · '}{sourceNames[evidence.source] || evidence.source || '카탈로그 저장 자료'}
        {date && ` · ${date} 수집 (UTC)`}
      </small>
      <p>{evidence.quote}</p>
    </blockquote>
  )
}

function BookCover({ cover }) {
  return (
    <span className="market-book-cover" aria-hidden="true">
      {cover?.startsWith('https://') && (
        <img src={cover} width="56" height="80" alt="" loading="lazy" referrerPolicy="no-referrer"
          onError={(event) => { event.currentTarget.hidden = true }} />
      )}
    </span>
  )
}

function Suggestion({ suggestion, book, cover }) {
  const action = suggestion.action
  const focus = action.match(suggestionFocus)
  const focusEnd = focus ? focus.index + focus[0].length : 0

  return (
    <section className="plan-card market-card" aria-labelledby="market-suggestion">
      <header className="market-card-heading"><h2 id="market-suggestion">기획을 고칠 한 가지</h2></header>
      <dl className="market-suggestion-comparison">
        <div>
          <dt>수정 전</dt>
          <dd>{suggestion.proposal_excerpt || '기획안에서 인용한 문구가 없습니다.'}</dd>
        </div>
        <div className="market-suggestion-after">
          <dt>수정 후 제안</dt>
          <dd>{focus ? <>{action.slice(0, focus.index)}<mark>{focus[0]}</mark>{action.slice(focusEnd)}</> : action}</dd>
        </div>
      </dl>
      <div className="market-suggestion-reason">
        <h3 className="market-subheading">수정 이유</h3>
        <p>{suggestion.rationale}</p>
      </div>
      {(book || suggestion.evidence) && (
        <div className="market-suggestion-evidence">
          <h3 className="market-subheading">근거</h3>
          {book && (
            <a className="market-evidence-book" href={`#market-${book.isbn13}`}>
              <BookCover cover={cover} />
              <span className="market-book-name">
                <strong>{book.title}</strong>
                <small>비교 도서 카드로 이동 <span aria-hidden="true">↓</span></small>
              </span>
            </a>
          )}
          {suggestion.evidence && (
            <details className="market-details">
              <summary>근거 발췌 보기</summary>
              <Evidence evidence={suggestion.evidence} />
            </details>
          )}
        </div>
      )}
    </section>
  )
}

function Demand({ demand, selectedCount }) {
  const monthlyTrend = demand.monthly_trend ?? []
  const completeCount = demand.complete_book_count
  const comparisonTopics = demand.reference_topics
  const hasComparableTrend = completeCount > 0 && monthlyTrend.length === 12 && monthlyTrend.every(
    (month) => month.loan_count != null && month.observed_book_count === completeCount,
  )
  return (
    <section className="plan-card market-card" aria-labelledby="market-demand">
      <header className="market-card-heading">
        <h2 id="market-demand">대출 수요</h2>
        {demand.period_from && <span className="market-badge">{demand.period_from} ~ {demand.period_to}</span>}
      </header>
      <dl className="market-stat-grid market-demand-metrics">
        <div className="market-stat-primary"><dt>선택 도서 중앙값</dt><dd>{unit(demand.median_loans, '건')}</dd></div>
        <div><dt>비교군 중앙값</dt><dd>{unit(demand.reference_median_loans, '건')}</dd></div>
        <div><dt>비교군 중앙값 초과</dt><dd>{unit(demand.books_above_reference, ` / ${demand.complete_book_count}권`)}</dd></div>
        <div><dt>상위 3권 대출 비중</dt><dd>{unit(demand.top3_share_pct, '%')}</dd></div>
      </dl>
      <div className="market-chart-panel">
        <h3 className="market-subheading">선택 도서 월별 대출</h3>
        {hasComparableTrend ? (
          <>
            <p id="market-trend-note" className="market-caption">12개월 모두 관측된 {completeCount}권의 월별 대출 합계</p>
            <LoanTrendChart months={monthlyTrend} />
          </>
        ) : (
          <p className="market-caption">{completeCount > 0
            ? '동일한 도서 기준으로 월별 추이를 보려면 보고서를 새로 생성해 주세요.'
            : '12개월 모두 대출 자료가 있는 선택 도서가 없어 월별 추이를 표시할 수 없습니다.'}</p>
        )}
      </div>
      <details className="market-details">
        <summary>대출 자료 및 비교 기준</summary>
        <dl className="market-data-list">
          {demand.source && <div><dt>출처</dt><dd>{sourceNames[demand.source] || demand.source}</dd></div>}
          <div><dt>1개월 이상 관측</dt><dd>{unit(demand.observed_book_count, ` / ${selectedCount}권`)}</dd></div>
          <div><dt>12개월 모두 관측</dt><dd>{unit(completeCount, ` / ${selectedCount}권`)}</dd></div>
          {comparisonTopics?.length !== 0 && (
            <div><dt>비교군</dt><dd>{unit(demand.reference_book_count, '권')}</dd></div>
          )}
          {comparisonTopics?.length > 0 && (
            <div><dt>비교 분야</dt><dd>{comparisonTopics.map((topic) => referenceLabels[topic] || topic).join(', ')}</dd></div>
          )}
        </dl>
        {demand.used_earlier_window && <p>최근 완료 월까지의 표본이 부족해 비교가 가능한 이전 기간을 사용했습니다.</p>}
        {comparisonTopics?.length > 0 && <p>비교군은 선택 도서와 출간연도가 1년 이내이며 같은 기간 12개월이 관측된 도서입니다.</p>}
        {comparisonTopics?.length === 0 && <p>공통 비교 분야가 없어 선택 도서의 대출 현황을 표시합니다.</p>}
        <p>수요 비교에는 12개월이 관측된 선택 도서 3권과 비교군 5권 이상을 사용합니다.</p>
      </details>
    </section>
  )
}

function PublicationScope({ scope }) {
  const counts = Object.entries(scope.counts_by_year ?? {})
  const knownCount = counts.reduce((sum, [, count]) => sum + count, 0)
  let position = 0
  const years = counts.map(([year, count], index) => {
    const start = position
    position += count
    return { year, count, start, end: position, color: publicationColors[index % publicationColors.length] }
  })
  const slices = knownCount > 0
    ? years.map(({ color, start, end }) => `${color} ${start / knownCount}turn ${end / knownCount}turn`).join(', ')
    : null

  return (
    <section className="plan-card market-card" aria-labelledby="market-publication-years">
      <header className="market-card-heading">
        <h2 id="market-publication-years">선택 도서의 출간연도</h2>
        <span className="market-badge">선택 {unit(scope.selected_book_count, '권')}</span>
      </header>
      {slices ? (
        <div className="market-year-distribution">
          <div className="market-year-donut" style={{ backgroundImage: `conic-gradient(${slices})` }}>
            <div className="market-year-total">
              <strong>{unit(knownCount, '권')}</strong>
              <small>출간연도 확인</small>
            </div>
          </div>
          <dl className="market-year-legend" aria-label="연도별 출간 도서 수">
            {years.map(({ year, count, color }) => (
              <div key={year}>
                <dt><span aria-hidden="true" style={{ backgroundColor: color }} />{year}년</dt>
                <dd>{unit(count, '권')}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p>확인된 출간연도가 없습니다.</p>
      )}
    </section>
  )
}

function PriceSummary({ prices, selectedCount }) {
  const bands = prices.bands ?? []
  const books = prices.books ?? []
  const maxBandCount = Math.max(1, ...bands.map((band) => band.book_count))

  return (
    <section className="plan-card market-card market-prices" aria-labelledby="market-prices">
      <header className="market-card-heading">
        <h2 id="market-prices">비교 도서의 정가</h2>
        <span className="market-badge">확인 {number.format(prices.included_book_count)} / {unit(selectedCount, '권')}</span>
      </header>
      {prices.included_book_count > 0 ? (
        <>
          <dl className="market-stat-grid market-price-metrics">
            <div><dt>최저</dt><dd>{unit(prices.min_price, '원')}</dd></div>
            <div className="market-stat-primary"><dt>중앙값</dt><dd>{unit(prices.median_price, '원')}</dd></div>
            <div><dt>최고</dt><dd>{unit(prices.max_price, '원')}</dd></div>
          </dl>
          {bands.length > 0 && (
            <>
              <h3 className="market-subheading market-price-bands-heading">가격대별 도서 수 <small>원 · 상한 미포함</small></h3>
              <dl className="market-price-bands">
                {bands.map((band) => (
                  <div key={band.from_inclusive}>
                    <dt>{number.format(band.from_inclusive)}–{number.format(band.to_exclusive)}</dt>
                    <dd>
                      <span className="market-price-track" aria-hidden="true">
                        <span style={{ width: `${(band.book_count / maxBandCount) * 100}%` }} />
                      </span>
                      <strong>{unit(band.book_count, '권')}</strong>
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </>
      ) : (
        <p>확인된 정가가 없습니다.</p>
      )}
      {books.length > 0 && (
        <details className="market-details">
          <summary>도서별 정가 보기</summary>
          <div className="market-table-wrap">
            <table className="market-table market-price-table">
              <thead><tr><th scope="col">도서</th><th scope="col">정가</th><th scope="col">출처 · 확인일</th></tr></thead>
              <tbody>{books.map((book) => (
                <tr key={book.isbn13}>
                  <th scope="row">{book.title}</th>
                  <td>{unit(book.amount, '원')}</td>
                  <td>
                    {sourceNames[book.source] || book.source}
                    {book.observed_at && <time dateTime={book.observed_at.slice(0, 10)}>{book.observed_at.slice(0, 10)}</time>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

function BookEvidence({ book, citation }) {
  const topic = book.topic_evidence
  const passage = topic?.passage
  const evidence = book.evidence
  const repeated = passage && evidence && passage.quote === evidence.quote &&
    passage.field === evidence.field && passage.source === evidence.source
  return (
    <>
      {topic && (
        <>
          {topic.proposal_excerpt
            ? <p><strong>기획안에서</strong> · {topic.proposal_excerpt}</p>
            : <p><strong>기획안과 겹치는 표현</strong> · {topic.matched_terms.join(' · ')}</p>}
          <Evidence evidence={passage} citation={citation} />
        </>
      )}
      {!topic && evidence && !book.target_evidence && !book.purpose_evidence && book.difference_status !== 'phrase_found' &&
        <p>검색 순위로 포함한 참고 도서입니다.</p>}
      {!repeated && <Evidence evidence={evidence} citation={citation} />}
      {!evidence && book.difference_status !== 'unavailable' &&
        <p>확보한 책소개와 목차가 없어 도서명과 추천 근거를 표시합니다.</p>}
    </>
  )
}

function Competitors({ books, covers, receipt }) {
  const { detailPending, detailStatus, openBookDetails } = useBookDetails(receipt)

  return (
    <section className="plan-card market-card" aria-labelledby="market-competitors">
      <header className="market-card-heading">
        <h2 id="market-competitors">직접 비교할 도서</h2>
        <span className="market-badge">{unit(books.length, '권')}</span>
      </header>
      {books.length === 0 ? <p>비교 도서가 없습니다.</p> : (
        <ul className="market-books" role="list">
          {books.map((book) => {
            const cover = covers.get(book.isbn13)
            const explanation = book.comparison_explanation
            return (
              <li className="market-book" key={book.isbn13} id={`market-${book.isbn13}`}>
                <h3 className="market-subheading">
                  <button type="button" className="market-book-link" disabled={!receipt || Boolean(detailPending)}
                    aria-label={`${book.title} 카카오 책 검색 (새 탭)`}
                    onClick={() => void openBookDetails(book.isbn13)}>
                    <BookCover cover={cover} />
                    <span className="market-book-name">
                      <span>{book.title}</span>
                      <small>{detailPending === book.isbn13 ? '상세정보 확인 중…' : '카카오 책 검색 ↗'}</small>
                    </span>
                  </button>
                </h3>
                <p className="market-caption">{[book.publisher, book.publication_year, book.isbn13].filter(Boolean).join(' · ')}</p>
                {detailStatus?.isbn === book.isbn13 && (
                  <p className="market-caption" role="status">{detailStatus.href
                    ? <a className="market-evidence-link" href={detailStatus.href} target="_blank" rel="noopener noreferrer">{detailStatus.message}</a>
                    : detailStatus.message}</p>
                )}
                {differenceBadges[book.difference_status] && (
                  <span className="market-badge market-book-status" data-status={book.difference_status}>
                    {differenceBadges[book.difference_status]}
                  </span>
                )}
                <dl className="market-stat-grid market-book-metrics">
                  <div><dt>12개월 대출</dt><dd>{unit(book.loans_12m, '건')}</dd></div>
                  <div><dt>정가</dt><dd>{unit(book.list_price, '원')}</dd></div>
                </dl>
                <details className="market-details">
                  <summary>비교 근거 보기</summary>
                  {explanation && (
                    <div className="market-comparison-summary">
                      <h4>AI 비교 요약</h4>
                      <p>{explanation.summary}</p>
                    </div>
                  )}
                  {differenceLabels[book.difference_status] && <p>{differenceLabels[book.difference_status]}</p>}
                  <BookEvidence book={book} citation={explanation?.evidence} />
                  {book.target_evidence && (
                    <><h4>독자층 일치 근거</h4><Evidence evidence={book.target_evidence} citation={explanation?.evidence} /></>
                  )}
                  {book.purpose_evidence && (
                    <><h4>출판 목적 일치 근거</h4><Evidence evidence={book.purpose_evidence} citation={explanation?.evidence} /></>
                  )}
                </details>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default function MarketReport({ search, onBack, onEdit, onRetry }) {
  const report = search?.report
  const demand = report?.demand
  const suggestion = report?.suggestion
  const evidenceBook = suggestion?.evidence_isbn && report.competitors.find((book) => book.isbn13 === suggestion.evidence_isbn)
  const covers = new Map((search?.books ?? []).map((book) => [book.isbn, book.cover]))
  return (
    <main className="main publishing-plan market-report">
      <header className="plan-topbar">
        <nav aria-label="보고서 탐색">
          {search && <a className="search-link" href="/similar-books" onClick={onBack}>비교 도서 돌아보기</a>}
          <a className="search-link" href="/publishing-plan" onClick={onEdit}>기획안 작성</a>
        </nav>
      </header>
      <div className="plan-content">
        <div className="plan-heading"><h1>출간 검토 보고서</h1></div>
        {!report ? (
          <section className="plan-card market-card">
            <p role="status">{search?.reportMessage || '기획안을 제출하고 비교할 도서를 선택해주세요.'}</p>
            {search?.canRetryStatus && <button type="button" onClick={onRetry}>상태 다시 확인</button>}
          </section>
        ) : (
          <div className="market-sections">
            <section className="plan-card market-card market-overview" aria-labelledby="market-assessment">
              <header className="market-card-heading">
                <h2 id="market-assessment">{demandLabels[demand.assessment]}</h2>
                <span className="market-badge">선택 도서 {unit(report.scope.selected_book_count, '권')}</span>
              </header>
              {demand.assessment !== 'insufficient_data' && demand.median_loans != null && demand.reference_median_loans != null && (
                <p className="market-overview-comparison">
                  12개월 대출 중앙값은 선택 도서 <strong>{unit(demand.median_loans, '건')}</strong>,
                  {' '}별도로 찾은 비슷한 도서 <strong>{unit(demand.reference_median_loans, '건')}</strong>이에요.
                </p>
              )}
              {demand.complete_book_count != null && demand.reference_book_count != null && (
                <p className="market-caption market-overview-coverage">
                  같은 12개월 동안 대출 기록이 모두 있는 책은 선택한 {unit(report.scope.selected_book_count, '권')} 중{' '}
                  {unit(demand.complete_book_count, '권')}과 별도로 찾은 비슷한 도서 {unit(demand.reference_book_count, '권')}이에요.
                </p>
              )}
              <p className="market-overview-title">{search.title || '제목 미정'}</p>
              {report.scope.as_of && <p className="market-caption">분석 기준일 {report.scope.as_of}</p>}
              {report.data_notes?.length > 0 && (
                <details className="market-details">
                  <summary>보고서 자료 안내</summary>
                  <ul className="market-notes">{report.data_notes.map((note) => <li key={note}>{note}</li>)}</ul>
                </details>
              )}
            </section>
            {suggestion && <Suggestion suggestion={suggestion} book={evidenceBook} cover={covers.get(evidenceBook?.isbn13)} />}
            <Demand demand={demand} selectedCount={report.scope.selected_book_count} />
            <div className="market-summary-grid">
              <PublicationScope scope={report.scope} />
              <PriceSummary prices={report.prices} selectedCount={report.scope.selected_book_count} />
            </div>
            <Competitors books={report.competitors} covers={covers} receipt={search.receipt} />
          </div>
        )}
      </div>
    </main>
  )
}
