/**
 * A heading's anchor as GitHub writes it, which is how a document links its own sections:
 * "4. Settings (the `.env` file)" is `4-settings-the-env-file`.
 *
 * @param {string} text the heading as shown (no markdown marks)
 * @returns {string}
 */
export function headingSlug(text) {
    return text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
};
