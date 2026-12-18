import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSuperNav } from '../context/SuperNavContext';
import { FormaBlockStudio } from '../features/formablock/FormaBlockStudio';
import { SavedFormaModel } from '../features/formablock/types/studio';
import { workspaceStateSync } from '../lib/workspaceStateSync';
import { InlineAppDocsPanel } from './AppDocsView';

interface MotionVisualizer3DProps {
  onNavigate?: (section: any) => void;
}

export const MotionVisualizer3D: React.FC<MotionVisualizer3DProps> = () => {
  const { dbUser, firebaseUser, isGuest } = useAuth();
  const { getActiveSubView, setAppSubView } = useSuperNav();
  const userKey = dbUser?.id || firebaseUser?.uid || 'guest';
  const signedIn = Boolean((dbUser || firebaseUser) && !isGuest);
  const subView = getActiveSubView('motion-3d') || 'frames';

  const [savedModels, setSavedModels] = useState<SavedFormaModel[]>([]);
  const [autosaveXml, setAutosaveXml] = useState<string | null>(null);

  useEffect(() => {
    const k = String(userKey);
    const localModels = workspaceStateSync.readLocal<SavedFormaModel[]>(k, 'motion_3d_models', []);
    setSavedModels(Array.isArray(localModels) ? localModels : []);
    const localXml = workspaceStateSync.readLocal<string | null>(k, 'motion_3d_autosave', null);
    if (localXml) setAutosaveXml(localXml);

    if (signedIn) {
      workspaceStateSync.loadKey<SavedFormaModel[]>(k, true, 'motion_3d_models', []).then((rows) => {
        if (Array.isArray(rows)) setSavedModels(rows);
      });
      workspaceStateSync.loadKey<string | null>(k, true, 'motion_3d_autosave', null).then((xml) => {
        if (xml) setAutosaveXml(xml);
      });
    }
  }, [userKey, signedIn]);

  const handleSaveModel = (model: SavedFormaModel) => {
    setSavedModels((prev) => {
      const next = [model, ...prev].slice(0, 24);
      workspaceStateSync.saveKey(String(userKey), signedIn, 'motion_3d_models', next);
      return next;
    });
  };

  const handleDeleteModel = (id: string) => {
    setSavedModels((prev) => {
      const next = prev.filter((m) => m.id !== id);
      workspaceStateSync.saveKey(String(userKey), signedIn, 'motion_3d_models', next);
      return next;
    });
  };

  const handleAutosaveXml = (xml: string) => {
    setAutosaveXml(xml);
    workspaceStateSync.saveKey(String(userKey), signedIn, 'motion_3d_autosave', xml);
  };

  return (
    <FormaBlockStudio
      externalSubView={subView}
      onSubViewChange={(sv) => setAppSubView('motion-3d', sv)}
      savedModels={savedModels}
      onSaveModelToCloud={handleSaveModel}
      onDeleteSavedModel={handleDeleteModel}
      autosaveXml={autosaveXml}
      onAutosaveXml={handleAutosaveXml}
      docsContent={<InlineAppDocsPanel appId="motion-3d" />}
    />
  );
};
