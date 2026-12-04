'use client';

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import styles from './ToasterPuzzle.module.css';
import { connectPhotoToTerminal, type ToasterConnections } from './toasterPuzzleModel';

export type ToasterPhoto = {
  index: number;
  src: string;
};

export type ToasterPuzzleProps = {
  photos: ToasterPhoto[];
  terminals: string[];
  connections: ToasterConnections;
  canPreview: boolean;
  checking: boolean;
  completed: boolean;
  lockSeconds: number;
  message?: string;
  labels: {
    boardLabel: string;
    photo: (index: number) => string;
    terminal: (letter: string) => string;
    connectPrompt: string;
    check: string;
    checking: string;
    completed: string;
    locked: (seconds: number) => string;
  };
  onConnectionsChange: (connections: ToasterConnections) => void;
  onCheck: () => void;
};

const wireColors = ['#c66d57', '#4f8a74', '#587ea0', '#c39a3e', '#986a9e', '#4f9aa1'];

type WirePoint = { x: number; y: number };
type WireAnchors = { source: WirePoint; terminal?: WirePoint };

export function ToasterPuzzle({
  photos,
  terminals,
  connections,
  canPreview,
  checking,
  completed,
  lockSeconds,
  message,
  labels,
  onConnectionsChange,
  onCheck,
}: ToasterPuzzleProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<number | null>(null);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(null);
  const [activeDrag, setActiveDrag] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [wireAnchors, setWireAnchors] = useState<Record<number, WireAnchors>>({});
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const pointerMoved = useRef(false);

  const interactionDisabled = checking || completed || lockSeconds > 0;
  const canShowPreview = canPreview && !message;
  const count = Math.max(photos.length, terminals.length);
  const boardStyle = { '--item-count': count } as CSSProperties;
  const canCheck = photos.every((photo) => Boolean(connections[photo.index]));

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const measureAnchors = () => {
      const bounds = board.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;

      const toBoardPoint = (element: Element): WirePoint => {
        const rect = element.getBoundingClientRect();
        return {
          x: ((rect.left + rect.width / 2 - bounds.left) / bounds.width) * 100,
          y: ((rect.top + rect.height / 2 - bounds.top) / bounds.height) * 1000,
        };
      };

      const nextAnchors = Object.fromEntries(
        photos.flatMap((photo) => {
          const source = board.querySelector(`[data-wire-source="${photo.index}"]`);
          const letter = connections[photo.index];
          const terminal = letter ? board.querySelector(`[data-wire-terminal="${letter}"]`) : null;
          if (!source) return [];

          return [
            [
              photo.index,
              {
                source: toBoardPoint(source),
                terminal: terminal ? toBoardPoint(terminal) : undefined,
              },
            ],
          ];
        }),
      );

      setWireAnchors(nextAnchors);
    };

    measureAnchors();
    const observer = new ResizeObserver(measureAnchors);
    observer.observe(board);
    return () => observer.disconnect();
  }, [connections, photos]);

  const connect = (photoIndex: number, terminal: string) => {
    if (interactionDisabled) return;
    const current = connections[photoIndex];
    onConnectionsChange(
      connectPhotoToTerminal(connections, photoIndex, current === terminal ? null : terminal),
    );
    setSelectedPhoto(null);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (activeDrag === null || !boardRef.current) return;
    const start = pointerStart.current;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) {
      pointerMoved.current = true;
    }
    const bounds = boardRef.current.getBoundingClientRect();
    setDragPoint({
      x: ((event.clientX - bounds.left) / bounds.width) * 100,
      y: ((event.clientY - bounds.top) / bounds.height) * 1000,
    });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (activeDrag === null) return;
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-wire-terminal]');
    const terminal = target?.dataset.wireTerminal;
    if (terminal) connect(activeDrag, terminal);
    else if (pointerMoved.current && connections[activeDrag]) {
      onConnectionsChange(connectPhotoToTerminal(connections, activeDrag, null));
    }
    setActiveDrag(null);
    setDragPoint(null);
    pointerStart.current = null;
    pointerMoved.current = false;
    event.preventDefault();
  };

  const beginDrag = (event: PointerEvent<HTMLButtonElement>, photoIndex: number) => {
    if (interactionDisabled || !boardRef.current) return;
    event.preventDefault();
    setSelectedPhoto(photoIndex);
    setActiveDrag(photoIndex);
    pointerStart.current = { x: event.clientX, y: event.clientY };
    pointerMoved.current = false;
    const bounds = boardRef.current.getBoundingClientRect();
    setDragPoint({
      x: ((event.clientX - bounds.left) / bounds.width) * 100,
      y: ((event.clientY - bounds.top) / bounds.height) * 1000,
    });
    boardRef.current.setPointerCapture(event.pointerId);
  };

  if (photos.length === 0 || terminals.length === 0) return null;

  return (
    <div>
      <div
        ref={boardRef}
        className={styles.puzzle}
        style={boardStyle}
        aria-label={labels.boardLabel}
        role="group"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          if (activeDrag !== null && pointerMoved.current && connections[activeDrag]) {
            onConnectionsChange(connectPhotoToTerminal(connections, activeDrag, null));
          }
          setActiveDrag(null);
          setDragPoint(null);
          pointerStart.current = null;
          pointerMoved.current = false;
        }}
        data-testid="toaster-puzzle-board"
      >
        <svg
          className={styles.wires}
          viewBox="0 0 100 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Object.entries(connections).map(([photoIndex, terminal]) => {
            const from = Number(photoIndex);
            const anchors = wireAnchors[from];
            if (from < 0 || from >= photos.length || !anchors?.terminal) return null;
            const middleX = (anchors.source.x + anchors.terminal.x) / 2;
            return (
              <path
                key={from}
                d={`M ${anchors.source.x} ${anchors.source.y} C ${middleX} ${anchors.source.y}, ${middleX} ${anchors.terminal.y}, ${anchors.terminal.x} ${anchors.terminal.y}`}
                className={styles.wire}
                style={{ '--wire-color': wireColors[from % wireColors.length] } as CSSProperties}
              />
            );
          })}
          {activeDrag !== null && dragPoint && wireAnchors[activeDrag] && (
            <path
              d={`M ${wireAnchors[activeDrag].source.x} ${wireAnchors[activeDrag].source.y} C ${(wireAnchors[activeDrag].source.x + dragPoint.x) / 2} ${wireAnchors[activeDrag].source.y}, ${(wireAnchors[activeDrag].source.x + dragPoint.x) / 2} ${dragPoint.y}, ${dragPoint.x} ${dragPoint.y}`}
              className={`${styles.wire} ${styles.wirePreview}`}
              style={
                { '--wire-color': wireColors[activeDrag % wireColors.length] } as CSSProperties
              }
            />
          )}
        </svg>

        <div className={styles.column}>
          {photos.map((photo) => {
            const color = wireColors[photo.index % wireColors.length];
            return (
              <div
                className={`${styles.sourceRow} ${previewIndex === photo.index ? styles.sourceRowPreview : ''}`}
                key={photo.index}
              >
                <button
                  type="button"
                  className={`${styles.photoButton} ${previewIndex === photo.index ? styles.photoButtonPreview : ''}`}
                  aria-label={labels.photo(photo.index)}
                  aria-pressed={selectedPhoto === photo.index}
                  disabled={interactionDisabled}
                  onClick={() =>
                    setSelectedPhoto((current) => (current === photo.index ? null : photo.index))
                  }
                  onPointerEnter={() => setPreviewIndex(photo.index)}
                  onPointerLeave={() => setPreviewIndex(null)}
                  onFocus={() => setPreviewIndex(photo.index)}
                  onBlur={() => setPreviewIndex(null)}
                  data-testid={`toaster-photo-${photo.index}`}
                  style={{ '--wire-color': color } as CSSProperties}
                >
                  <img className={styles.thumbnail} src={photo.src} alt="" draggable={false} />
                  {canShowPreview && previewIndex === photo.index && (
                    <span className={styles.preview} aria-hidden="true">
                      <img src={photo.src} alt="" />
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={styles.port}
                  style={{ '--wire-color': color } as CSSProperties}
                  aria-label={labels.photo(photo.index)}
                  data-wire-source={photo.index}
                  disabled={interactionDisabled}
                  onPointerDown={(event) => beginDrag(event, photo.index)}
                  onClick={() => setSelectedPhoto(photo.index)}
                />
              </div>
            );
          })}
        </div>

        <div className={styles.column}>
          {terminals.map((letter) => {
            const connectedPhoto = Object.entries(connections).find(
              ([, terminal]) => terminal === letter,
            )?.[0];
            const color =
              connectedPhoto === undefined
                ? undefined
                : wireColors[Number(connectedPhoto) % wireColors.length];
            return (
              <div className={styles.terminalRow} key={letter}>
                <button
                  type="button"
                  className={styles.port}
                  style={color ? ({ '--wire-color': color } as CSSProperties) : undefined}
                  aria-label={labels.terminal(letter)}
                  data-wire-terminal={letter}
                  data-connected={connectedPhoto !== undefined}
                  disabled={interactionDisabled}
                  onClick={() => selectedPhoto !== null && connect(selectedPhoto, letter)}
                  data-testid={`toaster-terminal-${letter}`}
                />
                <button
                  type="button"
                  className={styles.terminalButton}
                  aria-label={labels.terminal(letter)}
                  aria-pressed={selectedPhoto !== null}
                  data-connected={connectedPhoto !== undefined}
                  data-wire-terminal={letter}
                  disabled={interactionDisabled || selectedPhoto === null}
                  onClick={() => selectedPhoto !== null && connect(selectedPhoto, letter)}
                >
                  {letter}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <p className={styles.hint}>{labels.connectPrompt}</p>
      <div className={styles.actions}>
        <button
          className={styles.checkButton}
          type="button"
          disabled={interactionDisabled || !canCheck}
          onClick={onCheck}
          data-testid="toaster-check"
        >
          {completed
            ? labels.completed
            : lockSeconds > 0
              ? labels.locked(lockSeconds)
              : checking
                ? labels.checking
                : labels.check}
        </button>
      </div>

      {message && (
        <p className={styles.message} role="status" data-testid="toaster-message">
          {message}
        </p>
      )}
    </div>
  );
}
