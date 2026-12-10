"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

interface YouTubeFacadeProps {
  videoId: string;
  title: string;
  creator: string;
}

const validVideoIdPattern = /^[A-Za-z0-9_-]{11}$/;

export function YouTubeFacade({
  videoId,
  title,
  creator,
}: YouTubeFacadeProps) {
  const t = useTranslations("media.youtube");
  const [loadedVideoId, setLoadedVideoId] = useState<string | null>(null);
  const isLoaded = loadedVideoId === videoId;

  if (!validVideoIdPattern.test(videoId)) {
    return (
      <p className="youtube-facade-error" role="alert">
        {t("invalidVideoId")}
      </p>
    );
  }

  return (
    <section aria-label={title} className="youtube-facade">
      <div className="youtube-facade-frame">
        {isLoaded ? (
          <iframe
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            src={`https://www.youtube-nocookie.com/embed/${videoId}`}
            title={`${title} — ${creator}`}
          />
        ) : (
          <div className="youtube-facade-preview">
            <div className="youtube-facade-copy">
              <span className="youtube-facade-kicker">{t("creatorLabel")}</span>
              <p className="youtube-facade-title">{title}</p>
              <p className="youtube-facade-creator">{creator}</p>
            </div>
            <button
              className="youtube-facade-load"
              onClick={() => setLoadedVideoId(videoId)}
              type="button"
            >
              <svg
                aria-hidden="true"
                fill="none"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="m9 6 10 6-10 6V6Z" fill="currentColor" />
              </svg>
              {t("loadVideo")}
            </button>
          </div>
        )}
      </div>
      {!isLoaded ? (
        <p className="youtube-facade-privacy">{t("privacyHint")}</p>
      ) : null}
    </section>
  );
}
