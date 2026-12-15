"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  communityApi,
  communityApiExtra,
  communityErrorCode,
  isCommunityUnavailable,
  type CommunityBuild,
  type CommunityComment,
  type CommunityUser,
} from "@/lib/community-api";

export default function FortniteCommunityBuildPage() {
  const t = useTranslations("fortniteCommunity");
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = typeof params.id === "string" ? params.id : "";

  const [build, setBuild] = useState<CommunityBuild | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [user, setUser] = useState<CommunityUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState("");
  const [reportReason, setReportReason] = useState("SPAM");
  const [reportDetails, setReportDetails] = useState("");
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: "", description: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const result = await communityApi.getBuild(id);
      setBuild(result.build);
      setComments(result.comments);
      setEditForm({ title: result.build.title, description: result.build.description });
      setError(null);
    } catch (requestError) {
      setBuild(null);
      setError(
        isCommunityUnavailable(requestError)
          ? "DATABASE_UNAVAILABLE"
          : communityErrorCode(requestError),
      );
    } finally {
      setLoading(false);
    }
    try {
      const me = await communityApi.me();
      setUser(me.user);
    } catch {
      setUser(null);
    }
  }, [id]);

  useEffect(() => {
    // Initial fetch is a legitimate effect; the rule cannot see the awaits.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function act(action: () => Promise<unknown>, okKey: string): Promise<void> {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice(t(okKey));
      await load();
    } catch (actionError) {
      setNotice(
        isCommunityUnavailable(actionError)
          ? t("dbUnavailable")
          : t("errors." + communityErrorCode(actionError)),
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!build) return;
    await act(
      () =>
        communityApiExtra.update(build.id, {
          title: editForm.title,
          description: editForm.description,
          mode: build.mode,
          playstyle: build.playstyle,
          slots: build.slots,
          shareCode: build.shareCode,
        }),
      "editSaved",
    );
  }

  if (loading) {
    return (
      <div className="dashboard">
        <section className="fn-core-page">
          <p className="fn-core-note" data-cm-loading>
            {t("loading")}
          </p>
        </section>
      </div>
    );
  }

  if (error || !build) {
    return (
      <div className="dashboard">
        <section className="fn-core-page">
          <header className="fn-map-header">
            <p className="eyebrow">
              <span aria-hidden="true" className="eyebrow-mark" />
              {t("buildEyebrow")}
            </p>
            <div className="fn-map-title-row">
              <h1>
                {error === "DATABASE_UNAVAILABLE" ? t("unavailableTitle") : t("buildErrorTitle")}
              </h1>
            </div>
          </header>
          <div className="fn-map-blocked" data-cm-build-error>
            <h2>
              {error === "DATABASE_UNAVAILABLE" ? t("unavailableTitle") : t("buildErrorTitle")}
            </h2>
            <p>
              {error === "DATABASE_UNAVAILABLE" ? t("unavailableBody") : t("buildErrorBody")}
            </p>
            <p className="fn-map-blocked-reason">{error ?? "BUILD_NOT_FOUND"}</p>
            <div className="fn-map-blocked-actions">
              <a className="button button-primary" href={"/" + locale + "/fortnite/community"}>
                {t("backToCommunity")}
              </a>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const isOwner = user?.id === build.authorId;
  const sharePath = "/" + locale + "/fortnite/builds/" + build.shareCode;

  return (
    <div className="dashboard">
      <section className="fn-core-page">
        <header className="fn-map-header">
          <p className="eyebrow">
            <span aria-hidden="true" className="eyebrow-mark" />
            {t("buildEyebrow")}
          </p>
          <div className="fn-map-title-row">
            <h1>{build.title}</h1>
            <span className="fn-map-demo-badge">{t("modes." + build.mode)}</span>
          </div>
          <p className="fn-map-intro">
            <a href={"/" + locale + "/fortnite/community/profiles/" + build.authorHandle}>
              {t("byAuthor", { author: build.authorHandle })}
            </a>{" "}
            · {t("playstyles." + build.playstyle)} · {t("ratingLabel")}{" "}
            {build.ratingAverage.toFixed(1)} ({build.ratingCount}) · ♥ {build.favoriteCount}
          </p>
        </header>

        {build.description ? <p className="fn-core-note">{build.description}</p> : null}

        <ol className="fn-lo-slot-list fn-lo-slot-list-large" data-cm-slots>
          {build.slots.map((slot) => (
            <li key={"s-" + slot.slot}>
              <span className="fn-lo-slot-index">{slot.slot}</span>
              {slot.weaponId ? (
                <a href={"/" + locale + "/fortnite/weapons/" + encodeURIComponent(slot.weaponId)}>
                  {slot.weaponId}
                </a>
              ) : (
                <span>{slot.label || t("slotEmpty")}</span>
              )}
            </li>
          ))}
        </ol>

        <div className="fn-lo-share">
          <input aria-label={t("shareUrl")} onFocus={(e) => e.currentTarget.select()} readOnly value={sharePath} />
          <a className="button button-secondary" href={sharePath}>
            {t("openShareBuild")}
          </a>
        </div>

        {notice ? (
          <p className="fn-core-meta" data-cm-message>
            {notice}
          </p>
        ) : null}
        {user ? (
          <div className="fn-core-links" data-cm-actions>
            {[1, 2, 3, 4, 5].map((stars) => (
              <button
                aria-label={t("rateStars", { stars })}
                className="button button-secondary"
                disabled={busy}
                key={stars}
                onClick={() => void act(() => communityApi.rate(build.id, stars), "rated")}
                type="button"
              >
                {"★".repeat(stars)}
              </button>
            ))}
            <button
              className="button button-secondary"
              disabled={busy}
              onClick={() => void act(() => communityApi.favorite(build.id), "favoriteOk")}
              type="button"
            >
              {t("favorite")} ({build.favoriteCount})
            </button>
            {isOwner ? (
              <>
                <button
                  className="button button-secondary"
                  onClick={() => setEditing((value) => !value)}
                  type="button"
                >
                  {t("editBuild")}
                </button>
                <button
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm(t("deleteConfirm"))) return;
                    void act(() => communityApi.remove(build.id), "deleted").then(() => {
                      router.push("/" + locale + "/fortnite/community");
                    });
                  }}
                  type="button"
                >
                  {t("deleteBuild")}
                </button>
              </>
            ) : null}
          </div>
        ) : (
          <p className="fn-core-meta">{t("loginToInteract")}</p>
        )}

        {editing && isOwner ? (
          <form className="fn-lo-editor" data-cm-edit onSubmit={(event) => void saveEdit(event)}>
            <h2>{t("editBuild")}</h2>
            <label className="fn-map-field">
              <span className="fn-map-field-label">{t("editTitleLabel")}</span>
              <input
                maxLength={60}
                onChange={(event) => setEditForm({ ...editForm, title: event.target.value })}
                required
                value={editForm.title}
              />
            </label>
            <label className="fn-map-field">
              <span className="fn-map-field-label">{t("editDescriptionLabel")}</span>
              <textarea
                maxLength={280}
                onChange={(event) =>
                  setEditForm({ ...editForm, description: event.target.value })
                }
                rows={3}
                value={editForm.description}
              />
            </label>
            <div className="fn-core-links">
              <button className="button button-primary" disabled={busy} type="submit">
                {busy ? t("working") : t("saveChanges")}
              </button>
              <button
                className="button button-secondary"
                onClick={() => setEditing(false)}
                type="button"
              >
                {t("cancel")}
              </button>
            </div>
          </form>
        ) : null}
        <section className="fn-core-section" data-cm-comments>
          <h2>
            {t("commentsTitle")} ({comments.length})
          </h2>
          {comments.length === 0 ? (
            <p className="fn-core-note">{t("commentsEmpty")}</p>
          ) : (
            <ul className="fn-core-news">
              {comments.map((comment) => (
                <li key={comment.id}>
                  <h3>{comment.authorHandle}</h3>
                  <p>{comment.body}</p>
                  <span className="fn-core-meta">{comment.createdAt.slice(0, 10)}</span>
                </li>
              ))}
            </ul>
          )}

          {user ? (
            <form
              className="fn-core-links"
              onSubmit={(event) => {
                event.preventDefault();
                const body = commentBody;
                setCommentBody("");
                void act(() => communityApi.comment(build.id, body), "commentOk");
              }}
            >
              <input
                maxLength={500}
                minLength={1}
                onChange={(event) => setCommentBody(event.target.value)}
                placeholder={t("commentPlaceholder")}
                required
                value={commentBody}
              />
              <button className="button button-primary" disabled={busy} type="submit">
                {t("commentCta")}
              </button>
            </form>
          ) : null}

          {user && !isOwner ? (
            <div className="fn-core-links" data-cm-report>
              <select
                onChange={(event) => setReportReason(event.target.value)}
                value={reportReason}
              >
                <option value="SPAM">{t("reasons.SPAM")}</option>
                <option value="ABUSE">{t("reasons.ABUSE")}</option>
                <option value="COPYRIGHT">{t("reasons.COPYRIGHT")}</option>
                <option value="OTHER">{t("reasons.OTHER")}</option>
              </select>
              <input
                maxLength={500}
                onChange={(event) => setReportDetails(event.target.value)}
                placeholder={t("reportDetailsPlaceholder")}
                value={reportDetails}
              />
              <button
                className="button button-secondary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => communityApi.report(build.id, reportReason, reportDetails),
                    "reportOk",
                  )
                }
                type="button"
              >
                {t("reportCta")}
              </button>
            </div>
          ) : null}
        </section>

        <div className="fn-core-links">
          <a className="button button-secondary" href={"/" + locale + "/fortnite/community"}>
            {t("backToCommunity")}
          </a>
          <a
            className="button button-secondary"
            href={"/" + locale + "/fortnite/community/profiles/" + build.authorHandle}
          >
            {t("openProfile")}
          </a>
        </div>
      </section>
    </div>
  );
}


