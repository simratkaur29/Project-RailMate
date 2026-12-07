import { useState } from 'react';
import { fetchWikiInfo } from '../utils/destinationApis';

/**
 * AttractionCard — Displays an attraction with name, description, category,
 * an Add/Remove button for My Trip, and an on-demand live Wikipedia landmark lookup.
 */
function AttractionCard({ attraction, destinationName, isSaved, onToggleSave }) {
  const [wikiOpen, setWikiOpen] = useState(false);
  const [wikiState, setWikiState] = useState({ status: 'idle', data: null, error: '' });

  const categoryIcons = {
    'History and Heritage': '🏛️',
    Nature: '🌿',
    Shopping: '🛍️',
    'Family-Friendly': '👨‍👩‍👧‍👦',
  };

  const icon = categoryIcons[attraction.category] || '📍';
  const imageSrc = attraction.image || `/images/attractions/${attraction.id}.jpg`;

  const loadLandmarkInfo = async () => {
    setWikiState({ status: 'loading', data: null, error: '' });
    try {
      const data = await fetchWikiInfo(attraction.name, destinationName);
      setWikiState({ status: 'success', data, error: '' });
    } catch (err) {
      setWikiState({
        status: 'error',
        data: null,
        error: err.message || 'Could not load landmark details.',
      });
    }
  };

  const handleToggleWiki = () => {
    const nextOpen = !wikiOpen;
    setWikiOpen(nextOpen);
    if (nextOpen && wikiState.status === 'idle') {
      loadLandmarkInfo();
    }
  };

  return (
    <div className="attraction-card card">
      {imageSrc && (
        <div className="attraction-image-wrapper">
          <img
            src={imageSrc}
            alt={attraction.name}
            className="attraction-photo"
            loading="lazy"
            onError={(e) => {
              e.currentTarget.parentElement.style.display = 'none';
            }}
          />
        </div>
      )}
      <div className="attraction-card-header">
        <span className="attraction-icon">{icon}</span>
        <span className="badge badge-primary">{attraction.category}</span>
      </div>
      <h4 className="attraction-name">{attraction.name}</h4>
      <p className="attraction-desc">{attraction.description}</p>

      <div className="attraction-actions">
        <button
          className={`btn btn-sm ${isSaved ? 'btn-danger' : 'btn-accent'}`}
          onClick={() => onToggleSave(attraction, destinationName)}
          aria-label={isSaved ? `Remove ${attraction.name} from trip` : `Add ${attraction.name} to trip`}
        >
          {isSaved ? '✕ Remove from Trip' : '＋ Add to My Trip'}
        </button>

        <button
          type="button"
          className="btn btn-sm btn-outline"
          onClick={handleToggleWiki}
          aria-expanded={wikiOpen}
        >
          {wikiOpen ? 'Hide Info' : '📖 Live Info'}
        </button>
      </div>

      {wikiOpen && (
        <div className="landmark-wiki-box">
          {wikiState.status === 'loading' && (
            <p className="landmark-wiki-loading">⏳ Fetching live landmark info from Wikipedia...</p>
          )}
          {wikiState.status === 'error' && (
            <div className="landmark-wiki-error">
              <span>⚠️ {wikiState.error}</span>
              <button type="button" className="btn btn-sm btn-outline" onClick={loadLandmarkInfo}>
                🔄 Retry
              </button>
            </div>
          )}
          {wikiState.status === 'success' && wikiState.data && (
            <>
              <div className="landmark-wiki-subtitle">{wikiState.data.description}</div>
              <p className="landmark-wiki-extract">{wikiState.data.extract}</p>
              <a
                href={wikiState.data.pageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="landmark-wiki-link"
              >
                Read full article on Wikipedia ↗
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default AttractionCard;
