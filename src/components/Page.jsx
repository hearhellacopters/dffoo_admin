import "../css/Page.css";

/**
 * The top of every page: its name, a line about it and, on the pages whose list can be read again, the Refresh
 * button, always in the same corner.
 *
 * @param {{title: string, sub: string, onRefresh?: () => void, refreshing?: boolean, connected?: boolean}} props
 */
export function PageHeader({ title, sub, onRefresh, refreshing, connected }) {
    const blocked = refreshing || !connected;

    return (
        <div className="page-header">
            <h3>
                {title}
                <div className='sub-header'>{sub}</div>
            </h3>
            {onRefresh == undefined ? "" :
                <div className={`general-btn${blocked ? "-inactive" : ""} page-refresh`} onClick={() => !blocked && onRefresh()}>
                    {refreshing ? "Refreshing..." : "Refresh"}
                </div>
            }
        </div>
    );
};

/**
 * A page's "General Info" list.
 *
 * @param {{title?: string, children: import('react').ReactNode}} props the children are the list's `<li>`
 */
export function GeneralInfo({ title = "General Info:", children }) {
    return (
        <div className="page-info">
            <div>{title}</div>
            <hr/>
            <ul>{children}</ul>
        </div>
    );
};

/**
 * The Prev / Next row under a list shown a page at a time, as wide as the list.
 *
 * @param {{page: number, totalPages: number, count: string, onPage: (page: number) => void}} props count is how many
 * there are in all ("7 players"), "" while that is not known
 */
export function Pagination({ page, totalPages, count, onPage }) {
    return (
        <div className="page-nav">
            <div className={`general-btn${page <= 1 ? "-inactive" : ""}`} onClick={() => page > 1 && onPage(page - 1)}>
                ◀ Prev
            </div>
            <span className="page-nav-info">
                {`Page ${page} of ${totalPages}`}
                {count == "" ? "" : <span className="sub-header">{` (${count})`}</span>}
            </span>
            <div className={`general-btn${page >= totalPages ? "-inactive" : ""}`} onClick={() => page < totalPages && onPage(page + 1)}>
                Next ▶
            </div>
        </div>
    );
};
