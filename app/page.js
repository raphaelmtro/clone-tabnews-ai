import { Suspense } from "react";
import Celebration from "./celebration";

const tabNewsUrl = "https://www.tabnews.com.br";

async function getPublishedTotal() {
  try {
    const response = await fetch(
      `${tabNewsUrl}/api/v1/contents?strategy=new&per_page=1`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );

    const total = response.headers.get("X-Pagination-Total-Rows");
    if (response.ok && total !== null && /^\d+$/.test(total)) {
      return new Intl.NumberFormat("en").format(Number(total));
    }
  } catch {
    // Keep the page available if TabNews cannot be reached.
  }

  return null;
}

async function PublishedTotal() {
  const total = await getPublishedTotal();

  return total === null ? "Unavailable" : <strong>{total}</strong>;
}

export default function Home() {
  return (
    <main>
      <h1>Work in progress</h1>
      <p>
        At this exact moment, I&apos;m rebuilding the TabNews, a place in the
        internet for those who work with technology and need to consume content
        with concrete value.
      </p>
      <p className="published-total">
        Published content on TabNews:{" "}
        <span className="published-count" role="status">
          <Suspense fallback="Loading…">
            <PublishedTotal />
          </Suspense>
        </span>
      </p>
      <a href={tabNewsUrl}>Visit the official TabNews site</a>
      <Celebration />
    </main>
  );
}
