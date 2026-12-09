"use client";

import { useState, type KeyboardEvent } from "react";
import {
  CHECKED_AT,
  COMBINED_TOTAL,
  CONDUCTOR_SUMMARY,
  MERGED_PR_SAMPLES,
  MERGED_TOTAL,
  MERGED_WINDOW_START,
  PROOF_FACTS,
  REPO_SLUG,
  REPO_URL,
  RUN_STARTED_AT,
  STALE_CUTOFF,
  STALE_ISSUE_SAMPLES,
  STALE_TOTAL,
} from "./dispatch-data";
import styles from "./station.module.css";

type DispatchTab = "all" | "merged" | "stale" | "proof";

const TABS: Array<{ id: DispatchTab; label: string; count?: string }> = [
  { id: "all", label: "All", count: "10" },
  { id: "merged", label: "Merged PRs", count: "5" },
  { id: "stale", label: "Stale Sidings", count: "5" },
  { id: "proof", label: "Run Proof" },
];

export function DispatchLedger({ onClose }: { onClose?: () => void }) {
  const [activeTab, setActiveTab] = useState<DispatchTab>("all");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  const mergedPct = (MERGED_TOTAL / COMBINED_TOTAL) * 100;
  const stalePct = (STALE_TOTAL / COMBINED_TOTAL) * 100;
  const ratio = (STALE_TOTAL / MERGED_TOTAL).toFixed(2);

  const handleCopySummary = async () => {
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(CONDUCTOR_SUMMARY);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const helper = document.createElement("textarea");
        helper.value = CONDUCTOR_SUMMARY;
        helper.setAttribute("readonly", "");
        helper.style.position = "fixed";
        helper.style.left = "-9999px";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.focus();
        helper.select();
        copied = document.execCommand("copy");
        document.body.removeChild(helper);
      } catch {
        copied = false;
      }
    }

    setCopyState(copied ? "copied" : "error");
    window.setTimeout(() => setCopyState("idle"), 2600);
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveTab(TABS[(idx + 1) % TABS.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveTab(TABS[0].id);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveTab(TABS[TABS.length - 1].id);
    }
  };

  return (
    <article
      id="departure-ledger"
      className={styles.drawerLedger}
      aria-labelledby="ledger-title"
    >
      <div className={styles.drawerHead}>
        <div>
          <p className={styles.brassEyebrow}>
            <span className={styles.brassPip} aria-hidden="true" />
            FORM D · VERIFIED SNAPSHOT
          </p>
          <h2 id="ledger-title" className={styles.drawerTitle}>
            Conductor’s Departure Ledger
          </h2>
        </div>

        {onClose ? (
          <button
            type="button"
            className={styles.drawerClose}
            onClick={onClose}
            aria-label="Hide Dispatch Ledger"
          >
            ✕
          </button>
        ) : null}
      </div>

      <p className={styles.drawerMeta}>
        Manual run of the private, paused self-hosted Factory Automation on{" "}
        <code>omarchy</code>, captured{" "}
        <time dateTime={CHECKED_AT}>Dec 9, 2026 · 05:28:36 UTC</time> from public{" "}
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          {REPO_SLUG}
        </a>
        . Static snapshot, not a live feed.
      </p>

      {/* Candlelit Cream Summary Slip + Copy Button */}
      <div className={styles.summarySlip}>
        <span className={styles.slipTag}>OFFICIAL ONE-SENTENCE DISPATCH SUMMARY</span>
        <p className={styles.summaryQuote}>“{CONDUCTOR_SUMMARY}”</p>
        <button
          type="button"
          className={styles.copyButton}
          onClick={handleCopySummary}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect
              x="5"
              y="5"
              width="8.5"
              height="9"
              rx="1.4"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M3.2 11H2.8A1.3 1.3 0 0 1 1.5 9.7V2.8A1.3 1.3 0 0 1 2.8 1.5h6.9A1.3 1.3 0 0 1 11 2.8v.4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span>
            {copyState === "copied"
              ? "Copied Conductor Summary ✓"
              : copyState === "error"
              ? "Copy Failed — Select Text"
              : "Copy Conductor Summary"}
          </span>
        </button>
        <span className={styles.srOnly} role="status" aria-live="polite">
          {copyState === "copied" ? "Conductor summary copied to clipboard." : ""}
        </span>
      </div>

      {/* Side-by-side Verified Metrics + Brass-and-Emerald Gauge */}
      <div className={styles.metricGrid}>
        <div className={`${styles.metricSlip} ${styles.metricEmerald}`}>
          <span className={styles.metricBadgeEmerald}>MAINLINE · 7D</span>
          <strong className={styles.metricNum}>{MERGED_TOTAL.toLocaleString("en-US")}</strong>
          <span className={styles.metricUnit}>Merged PRs ({mergedPct.toFixed(1)}%)</span>
        </div>

        <div className={`${styles.metricSlip} ${styles.metricAmber}`}>
          <span className={styles.metricBadgeAmber}>SIDINGS · &gt;30D</span>
          <strong className={styles.metricNum}>{STALE_TOTAL.toLocaleString("en-US")}</strong>
          <span className={styles.metricUnit}>Stale Issues ({stalePct.toFixed(1)}%)</span>
        </div>
      </div>

      <div className={styles.gaugeBlock} aria-label="Mainline throughput versus backlog sidings">
        <div className={styles.gaugeLabels}>
          <span>Emerald Mainline: {MERGED_TOTAL}</span>
          <span className={styles.gaugeRatio}>1 : {ratio}</span>
          <span>Amber Siding: {STALE_TOTAL.toLocaleString("en-US")}</span>
        </div>
        <div className={styles.gaugeTrack}>
          <div className={styles.gaugeEmeraldFill} style={{ width: `${mergedPct}%` }} />
          <div className={styles.gaugeAmberFill} style={{ width: `${stalePct}%` }} />
        </div>
      </div>

      {/* Interactive Filter Tabs */}
      <div className={styles.tabsRow} role="tablist" aria-label="Dispatch ledger views">
        {TABS.map((tab, idx) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={selected ? `${styles.tabButton} ${styles.tabActive}` : styles.tabButton}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              <span>{tab.label}</span>
              {tab.count ? <span className={styles.tabCount}>{tab.count}</span> : null}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        className={styles.panelStage}
      >
        {(activeTab === "all" || activeTab === "merged") && (
          <section className={styles.telegraphSlip} aria-labelledby="merged-heading">
            <div className={styles.slipHead}>
              <div>
                <p className={styles.slipCodeEmerald}>SLIP A · MERGED PULL REQUESTS</p>
                <h3 id="merged-heading" className={styles.slipHeading}>
                  5 Verified Shipped Samples (of 214)
                </h3>
              </div>
              <span className={styles.slipCountPillEmerald}>7d window</span>
            </div>
            <p className={styles.slipNote}>
              <time dateTime={MERGED_WINDOW_START}>Dec 2</time> –{" "}
              <time dateTime={CHECKED_AT}>Dec 9, 2026 · 05:28:36 UTC</time> · newest updates first.
            </p>
            <ul className={styles.dispatchList} aria-label="Merged pull request samples">
              {MERGED_PR_SAMPLES.map((pr) => (
                <li key={pr.number}>
                  <a
                    href={pr.url}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.dispatchLink}
                  >
                    <span className={styles.seqStamp}>{pr.order}</span>
                    <span className={styles.itemPrimary}>
                      <strong>PR #{pr.number}</strong>
                      <small>omacom/omarchy · merged</small>
                    </span>
                    <span className={styles.linkArrow} aria-hidden="true">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(activeTab === "all" || activeTab === "stale") && (
          <section className={styles.telegraphSlip} aria-labelledby="stale-heading">
            <div className={styles.slipHead}>
              <div>
                <p className={styles.slipCodeAmber}>SLIP B · STALE OPEN ISSUES</p>
                <h3 id="stale-heading" className={styles.slipHeading}>
                  5 Oldest Siding Samples (of 1,699)
                </h3>
              </div>
              <span className={styles.slipCountPillAmber}>&gt;30d inactive</span>
            </div>
            <p className={styles.slipNote}>
              Updated strictly before{" "}
              <time dateTime={STALE_CUTOFF}>Nov 9, 2026 · 05:28:36 UTC</time> · oldest first.
            </p>
            <ul className={styles.dispatchList} aria-label="Stale open issue samples">
              {STALE_ISSUE_SAMPLES.map((issue) => (
                <li key={issue.number}>
                  <a
                    href={issue.url}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.dispatchLink}
                  >
                    <span className={styles.seqStampAmber}>{issue.order}</span>
                    <span className={styles.itemPrimary}>
                      <strong>Issue #{issue.number}</strong>
                      <small>
                        Updated <time dateTime={issue.updatedAt}>{issue.updatedLabel}</time>
                      </small>
                    </span>
                    <span className={styles.linkArrow} aria-hidden="true">
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {activeTab === "proof" && (
          <section className={styles.telegraphSlip} aria-labelledby="proof-heading">
            <div className={styles.slipHead}>
              <div>
                <p className={styles.slipCodeEmerald}>AUTOMATION RUN PROOF</p>
                <h3 id="proof-heading" className={styles.slipHeading}>
                  Sanitized Verification Dossier
                </h3>
              </div>
              <span className={styles.slipCountPillEmerald}>HTTP 200</span>
            </div>
            <p className={styles.slipNote}>
              Started <time dateTime={RUN_STARTED_AT}>2026-12-09T05:28:32.152Z</time> · Checked{" "}
              <time dateTime={CHECKED_AT}>2026-12-09T05:28:36Z</time>. No private identifiers or
              issue bodies published.
            </p>
            <dl className={styles.proofGrid}>
              {PROOF_FACTS.map((fact) => (
                <div key={fact.label} className={styles.proofRow}>
                  <dt>{fact.label}</dt>
                  <dd>
                    <strong>{fact.value}</strong>
                    <span>{fact.detail}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>

      <footer className={styles.drawerFooter}>
        <span>Stop D · Unofficial Guildmas Entry</span>
        <a href={REPO_URL} target="_blank" rel="noreferrer">
          omacom/omarchy ↗
        </a>
      </footer>
    </article>
  );
}
