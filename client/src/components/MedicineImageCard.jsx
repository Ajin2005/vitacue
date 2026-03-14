import { useState } from 'react';
import { FiPackage, FiImage } from 'react-icons/fi';
import './MedicineImageCard.css';

const FALLBACK_IMG = 'https://cdn-icons-png.flaticon.com/512/2522/2522104.png';

function ImageSlot({ src, label, alt, onClickImage }) {
    if (!src) {
        return (
            <div className="med-image-slot">
                <div className="no-image-placeholder">
                    <FiImage />
                    <span>No {label}</span>
                </div>
            </div>
        );
    }
    return (
        <div className="med-image-slot" onClick={() => onClickImage(src, label)}>
            <img src={src} alt={alt || label} loading="lazy" />
            <div className="med-image-label">{label}</div>
        </div>
    );
}

export default function MedicineImageCard({ medicine, compact = false }) {
    const [lightbox, setLightbox] = useState(null);

    const drugImages = medicine?.drugImages || {};
    const hasAnyImage = drugImages.tablet || drugImages.strip || drugImages.packaging;

    const handleClick = (url, label) => {
        setLightbox({ url, label });
    };

    if (!hasAnyImage && compact) return null;

    return (
        <>
            <div className="med-image-card">
                <div className="med-image-card-header">
                    <FiPackage />
                    <h4>{medicine.medicineName || medicine.name}</h4>
                    {(medicine.dosage) && (
                        <span className="med-dosage-pill">{medicine.dosage}</span>
                    )}
                </div>

                {hasAnyImage ? (
                    <>
                        <div className="med-images-grid">
                            <ImageSlot
                                src={drugImages.tablet}
                                label="Tablet"
                                alt={`${medicine.medicineName || medicine.name} tablet`}
                                onClickImage={handleClick}
                            />
                            <ImageSlot
                                src={drugImages.strip}
                                label="Strip"
                                alt={`${medicine.medicineName || medicine.name} strip`}
                                onClickImage={handleClick}
                            />
                            <ImageSlot
                                src={drugImages.packaging}
                                label="Box"
                                alt={`${medicine.medicineName || medicine.name} packaging`}
                                onClickImage={handleClick}
                            />
                        </div>
                        {drugImages.source && (
                            <div className="med-image-source">
                                📋 Source: <span className="source-badge">{drugImages.source}</span>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="med-images-grid">
                        <div className="med-image-slot">
                            <img src={medicine.imageUrl || FALLBACK_IMG} alt={medicine.medicineName || medicine.name} />
                            <div className="med-image-label">Generic</div>
                        </div>
                    </div>
                )}
            </div>

            {/* Lightbox */}
            {lightbox && (
                <div className="med-image-lightbox" onClick={() => setLightbox(null)}>
                    <img src={lightbox.url} alt={lightbox.label} />
                    <div className="lightbox-caption">
                        {medicine.medicineName || medicine.name} — {lightbox.label}
                    </div>
                </div>
            )}
        </>
    );
}

// Compact gallery card for dashboard
export function GalleryCard({ schedule, onClickImage }) {
    const drugImages = schedule?.drugImages || {};
    const hasImages = drugImages.tablet || drugImages.strip || drugImages.packaging;
    const [lightbox, setLightbox] = useState(null);

    const FALLBACK = 'https://cdn-icons-png.flaticon.com/512/2522/2522104.png';

    const handleClick = (url, label) => {
        setLightbox({ url, label });
    };

    return (
        <>
            <div className="gallery-card">
                <div className="gallery-card-images">
                    {['tablet', 'strip', 'packaging'].map(type => (
                        <div
                            key={type}
                            className="gallery-img-slot"
                            onClick={() => (drugImages[type]) && handleClick(drugImages[type], type)}
                        >
                            {drugImages[type] ? (
                                <>
                                    <img src={drugImages[type]} alt={`${schedule.medicineName} ${type}`} loading="lazy" />
                                    <div className="gallery-img-label">{type}</div>
                                </>
                            ) : (
                                <div className="no-image-placeholder">
                                    <FiImage />
                                    <span style={{ fontSize: '0.6rem' }}>{type}</span>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <div className="gallery-card-info">
                    <h4>💊 {schedule.medicineName}</h4>
                    <span className="gallery-dosage">{schedule.dosage}</span>
                    {drugImages.source && (
                        <div className="gallery-source">📋 {drugImages.source}</div>
                    )}
                </div>
            </div>

            {lightbox && (
                <div className="med-image-lightbox" onClick={() => setLightbox(null)}>
                    <img src={lightbox.url} alt={lightbox.label} />
                    <div className="lightbox-caption">
                        {schedule.medicineName} — {lightbox.label}
                    </div>
                </div>
            )}
        </>
    );
}
