import React, { useEffect, useRef, useState } from 'react';
import { MonitorPlay, ArrowLeft } from 'lucide-react';
import { CameraPreset, ProjectedScenePayload } from '../types/studio';
import { createInitialSlicePlane } from '../engine/sliceMath';
import { createInitialReferenceFrames } from '../engine/referenceFrameEngine';
import { CameraCommand, Viewport3D } from './Viewport3D';

interface ProjectorReceiverViewProps {
  roomCode: string;
  onExit: () => void;
}

export const ProjectorReceiverView: React.FC<ProjectorReceiverViewProps> = ({ roomCode, onExit }) => {
  const [snapshot, setSnapshot] = useState<ProjectedScenePayload>({
    objects: [],
    overrides: {},
    slicePlane: createInitialSlicePlane(),
    frames: createInitialReferenceFrames(),
    cameraFrameId: null,
    fixedCameraGaze: { enabled: false, position: [0, 2.2, 8], yawDeg: 0, pitchDeg: -8 },
    boundaryRadius: 24,
    selectedId: null,
    editingObjectId: null,
    isPlaying: true,
    timeSpeed: 1,
    simTime: 0,
    showMotionCurves: true,
    zoomScale: 1,
    sentAt: 0,
  });
  const [status, setStatus] = useState<'connecting' | 'connected' | 'closed'>('connecting');
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const simTimeRef = useRef(0);

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/project?room=${encodeURIComponent(roomCode)}&role=viewer`;
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => setStatus('connected');
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type?: string; payload?: ProjectedScenePayload };
        if (msg.type === 'state_update' && msg.payload) {
          setSnapshot(msg.payload);
          if (Math.abs(simTimeRef.current - msg.payload.simTime) > 0.35) {
            simTimeRef.current = msg.payload.simTime;
          }
        }
      } catch {
        // Ignore malformed frame
      }
    };
    ws.onclose = () => setStatus('closed');
    return () => {
      ws.close();
    };
  }, [roomCode]);

  const activeViewFrame = (snapshot.frames || []).find((f) => f.id === snapshot.cameraFrameId) || null;
  const mode = snapshot.fixedCameraGaze?.enabled
    ? 'fixed_gaze'
    : activeViewFrame?.cameraMode === 'first_person_gaze'
    ? 'frame_gaze'
    : activeViewFrame
    ? 'frame_orbit'
    : 'orbit';

  return (
    <div className="fixed inset-0 z-50 w-screen h-screen bg-[#060a14] text-slate-100 flex flex-col">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-950/90">
        <div className="flex items-center gap-2.5">
          <MonitorPlay className="w-4 h-4 text-cyan-400" />
          <span className="text-sm font-bold">Live Projection · Room {roomCode}</span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
              status === 'connected'
                ? 'bg-emerald-500/20 text-emerald-300'
                : status === 'connecting'
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {status === 'connected' ? 'Receiving Live' : status === 'connecting' ? 'Connecting...' : 'Disconnected'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(['iso', 'front', 'top', 'side'] as CameraPreset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setCameraCommand({ preset, nonce: Date.now() })}
              className="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs capitalize hover:border-cyan-400"
            >
              {preset}
            </button>
          ))}
          <button
            type="button"
            onClick={onExit}
            className="ml-2 px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Exit
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <Viewport3D
          objects={snapshot.objects}
          overrides={snapshot.overrides}
          slicePlane={snapshot.slicePlane}
          selectedId={snapshot.selectedId}
          onSelectObject={() => {}}
          isPlaying={snapshot.isPlaying}
          timeSpeed={snapshot.timeSpeed}
          simTimeRef={simTimeRef}
          cameraCommand={cameraCommand}
          zoomScale={snapshot.zoomScale || 1}
          editingObjectId={snapshot.editingObjectId}
          showMotionCurves={snapshot.showMotionCurves}
          activeViewFrame={activeViewFrame}
          allFrames={snapshot.frames || []}
          cameraBehaviorMode={mode}
          fixedCameraPose={snapshot.fixedCameraGaze}
          showReferenceFrames={false}
          arenaRadius={snapshot.boundaryRadius || 24}
        />
      </div>
    </div>
  );
};
