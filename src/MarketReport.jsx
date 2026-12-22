import LoanTrendChart from './LoanTrendChart.jsx'
import './MarketReport.css'

const number = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const sourceNames = {
  DATA4LIBRARY: '도서관정보나루',
  KAKAO_BOOK: '카카오 책 검색',
  NLK_ISBN: '국립중앙도서관 ISBN 서지',
  WIKIBOOK: '위키북스',
}
const demandLabels = {
  above_reference: '비교군보다 높은 대출 수요',
  at_reference: '비교군과 비슷한 대출 수요',
  below_reference: '비교군보다 낮은 대출 수요',
  insufficient_data: '대출 수요 판단 보류',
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
const unit = (value, suffix) => value == null ? '자료 없음' : `${number.format(value)}${suffix}`

function Evidence({ evidence }) {
  if (!evidence) return null
  const date = evidence.observed_at?.slice(0, 10)
  return (
    <blockquote>
      <small>{evidence.field === 'toc' ? '목차' : '책소개'} 발췌
        {' · '}{sourceNames[evidence.source] || evidence.source || '카탈로그 저장 자료'}
        {date && ` · ${date} 수집 (UTC)`}
      </small>
      <p>{evidence.quote}</p>
    </blockquote>
  )
}

function Demand({ demand, selectedCount }) {
  const monthlyTrend = demand.monthly_trend ?? []
  const completeCount = demand.complete_book_count
  const hasComparableTrend = completeCount > 0 && monthlyTrend.length === 12 && monthlyTrend.every(
    (month) => month.loan_count != null && month.observed_book_count === completeCount,
  )
  return (
    <section className="plan-card" aria-labelledby="market-demand">
      <h2 id="market-demand">대출 수요</h2>
      <p>{demand.period_from && `${demand.period_from} ~ ${demand.period_to} · `}
        {sourceNames[demand.source] || demand.source} · 선택 {selectedCount}권 중 1개월 이상 자료가 있는 도서 {demand.observed_book_count}권,
        12개월 모두 자료가 있는 도서 {completeCount}권</p>
      {demand.used_earlier_window && <p>최근 완료 월까지의 표본이 부족해, 비교가 가능한 위 기간을 사용했습니다.</p>}
      <dl className="market-metrics">
        <div><dt>선택 도서 대출 중앙값</dt><dd>{unit(demand.median_loans, '건')}</dd></div>
        <div><dt>비교군 대출 중앙값</dt><dd>{unit(demand.reference_median_loans, '건')}</dd></div>
        <div><dt>비교군 중앙값 초과</dt><dd>{unit(demand.books_above_reference, ` / ${demand.complete_book_count}권`)}</dd></div>
        <div><dt>상위 3권 대출 비중</dt><dd>{unit(demand.top3_share_pct, '%')}</dd></div>
      </dl>
      {demand.reference_topics?.length > 0 ? (
        <p>비교 분야는 {demand.reference_topics.map(topic => referenceLabels[topic] || topic).join(', ')}입니다.
          선택 도서와 출간연도가 1년 이내이며 같은 기간 12개월이 관측된 비교 도서 {demand.reference_book_count}권을 확보했습니다.</p>
      ) : Array.isArray(demand.reference_topics) ? (
        <p>선택한 도서에 공통으로 적용할 수 있는 비교 분야가 없어 선택 도서의 대출 현황을 표시합니다.</p>
      ) : (
        <p>이 보고서에서 사용한 비교 도서는 {demand.reference_book_count}권입니다.</p>
      )}
      <p>수요 비교에는 12개월이 관측된 선택 도서 3권과 비교군 5권 이상을 사용합니다.</p>
      <h3>선택 도서 월별 대출</h3>
      {hasComparableTrend ? (
        <>
          <p id="market-trend-note">12개월 모두 대출 자료가 있는 동일한 {completeCount}권의 월별 대출 건수를 합산했습니다.</p>
          <LoanTrendChart months={monthlyTrend} />
        </>
      ) : (
        <p>{completeCount > 0
          ? '동일한 도서 기준으로 월별 추이를 보려면 보고서를 새로 생성해 주세요.'
          : '12개월 모두 대출 자료가 있는 선택 도서가 없어 월별 추이를 표시할 수 없습니다.'}</p>
      )}
      {hasComparableTrend && (
        <details className="market-trend">
          <summary>월별 대출 건수 표로 보기</summary>
          <div className="search-table-wrap">
            <table className="market-table">
              <thead><tr><th scope="col">관측월</th><th scope="col">대출 건수</th><th scope="col">포함 도서</th></tr></thead>
              <tbody>{monthlyTrend.map((month) => (
                <tr key={month.month}>
                  <th scope="row">{month.month.slice(0, 7)}</th>
                  <td>{unit(month.loan_count, '건')}</td>
                  <td>{unit(month.observed_book_count, '권')}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

function PublicationScope({ scope }) {
  const counts = Object.entries(scope.counts_by_year ?? {})
  const knownCount = counts.reduce((sum, [, count]) => sum + count, 0)
  return (
    <section className="plan-card" aria-labelledby="market-publication-years">
      <h2 id="market-publication-years">선택 도서의 출간연도</h2>
      <p>선택 {scope.selected_book_count}권 중 출간연도 확인 {knownCount}권</p>
      {counts.length > 0 && (
        <ul className="market-price-list" aria-label="연도별 출간 도서 수">
          {counts.map(([year, count]) => <li key={year}>{year}년 · {unit(count, '권')}</li>)}
        </ul>
      )}
    </section>
  )
}

function BookEvidence({ book }) {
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
          <Evidence evidence={passage} />
        </>
      )}
      {!topic && evidence && !book.target_evidence && !book.purpose_evidence && book.difference_status !== 'phrase_found' &&
        <p>검색 순위로 포함한 참고 도서입니다.</p>}
      {!repeated && <Evidence evidence={evidence} />}
      {!evidence && book.difference_status !== 'unavailable' &&
        <p>확보한 책소개와 목차가 없어 도서명과 추천 근거를 표시합니다.</p>}
    </>
  )
}

export default function MarketReport({ search, onBack, onEdit, onRetry }) {
  const report = search?.report
  const suggestion = report?.suggestion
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
          <section className="plan-card">
            <p role="status">{search?.reportMessage || '기획안을 제출하고 비교할 도서를 선택해주세요.'}</p>
            {search?.canRetryStatus && <button type="button" onClick={onRetry}>상태 다시 확인</button>}
          </section>
        ) : (
          <>
            <section className="plan-card plan-banner" aria-labelledby="market-assessment">
              <h2 id="market-assessment">{demandLabels[report.demand.assessment]}</h2>
              <p>{search.title || '제목 미정'} · 비교 도서 {report.scope.selected_book_count}권 · {report.scope.as_of} 분석</p>
              {report.data_notes?.map((note) => <p key={note}>{note}</p>)}
            </section>
            <section className="plan-card" aria-labelledby="market-suggestion">
              <h2 id="market-suggestion">기획을 고칠 한 가지</h2>
              <h3>{suggestion.action}</h3>
              <p>{suggestion.rationale}</p>
              {suggestion.proposal_excerpt && <p><strong>검토한 기획안 문구</strong> · {suggestion.proposal_excerpt}</p>}
              {suggestion.evidence_isbn && (
                <a href={`#market-${suggestion.evidence_isbn}`}>
                  근거 도서 보기 · {report.competitors.find((book) => book.isbn13 === suggestion.evidence_isbn)?.title}
                </a>
              )}
              <Evidence evidence={suggestion.evidence} />
            </section>
            <Demand demand={report.demand} selectedCount={report.scope.selected_book_count} />
            <PublicationScope scope={report.scope} />
            <section className="plan-card" aria-labelledby="market-competitors">
              <h2 id="market-competitors">직접 비교할 도서</h2>
              <ol className="market-books">
                {report.competitors.map((book) => (
                  <li key={book.isbn13} id={`market-${book.isbn13}`}>
                    <h3>{book.title}</h3>
                    <p>{[book.publisher, book.publication_year, book.isbn13].filter(Boolean).join(' · ')}</p>
                    {differenceLabels[book.difference_status] && <p>{differenceLabels[book.difference_status]}</p>}
                    <BookEvidence book={book} />
                    {(book.target_evidence || book.purpose_evidence) && (
                      <details>
                        <summary>독자층과 출판 목적의 일치 근거</summary>
                        {book.target_evidence && <><p>독자층</p><Evidence evidence={book.target_evidence} /></>}
                        {book.purpose_evidence && <><p>출판 목적</p><Evidence evidence={book.purpose_evidence} /></>}
                      </details>
                    )}
                    <p>12개월 대출 {unit(book.loans_12m, '건')} · 정가 {unit(book.list_price, '원')}</p>
                  </li>
                ))}
              </ol>
            </section>
            <section className="plan-card" aria-labelledby="market-prices">
              <h2 id="market-prices">비교 도서의 정가</h2>
              <p>선택 {report.scope.selected_book_count}권 중 정가 확인 {report.prices.included_book_count}권</p>
              <dl className="market-metrics">
                <div><dt>최저 정가</dt><dd>{unit(report.prices.min_price, '원')}</dd></div>
                <div><dt>정가 중앙값</dt><dd>{unit(report.prices.median_price, '원')}</dd></div>
                <div><dt>최고 정가</dt><dd>{unit(report.prices.max_price, '원')}</dd></div>
              </dl>
              {report.prices.bands?.length > 0 && (
                <ul className="market-price-list" aria-label="정가 구간별 도서 수">
                  {report.prices.bands.map((band) => (
                    <li key={band.from_inclusive}>{unit(band.from_inclusive, '원')} 이상 {unit(band.to_exclusive, '원')} 미만
                      {' · '}{unit(band.book_count, '권')}</li>
                  ))}
                </ul>
              )}
              {report.prices.books.length > 0 && (
                <ul className="market-price-list">
                  {report.prices.books.map((book) => (
                    <li key={book.isbn13}>{book.title} · {unit(book.amount, '원')} · {sourceNames[book.source] || book.source}
                      {book.observed_at && ` · ${book.observed_at.slice(0, 10)} 확인`}</li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
