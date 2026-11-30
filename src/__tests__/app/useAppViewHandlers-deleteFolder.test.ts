import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAppViewHandlers } from '../../app/useAppViewHandlers';
import type { MouseEvent } from 'react';
import type { ChatState, FolderState } from '../../app/app-types';

describe('useAppViewHandlers - eliminación de carpetas', () => {
  it.each([true, false])('elimina desde el control de la carpeta (activa: %s)', async (active) => {
    const confirm = vi.spyOn(window, 'confirm');
    const handleDeleteFolder = vi.fn().mockResolvedValue(undefined);
    const setCurrentFolderId = vi.fn();
    const setActiveView = vi.fn();
    const folder = { handleDeleteFolder, currentFolderId: active ? 'f-1' : 'otra', setCurrentFolderId } as unknown as FolderState;
    const { result } = renderHook(() => useAppViewHandlers({
      activeView: 'project', chat: {} as ChatState, folder, setActiveView, setExternalPrompt: vi.fn(),
    }));

    const stopPropagation = vi.fn();
    await act(async () => result.current.handleDeleteFolder('f-1', { stopPropagation } as unknown as MouseEvent));

    expect(stopPropagation).toHaveBeenCalledOnce();
    expect(handleDeleteFolder).toHaveBeenCalledExactlyOnceWith('f-1');
    expect(confirm).not.toHaveBeenCalled();
    if (active) {
      expect(setCurrentFolderId).toHaveBeenCalledWith(null);
      expect(setActiveView).toHaveBeenCalledWith('chat');
    } else {
      expect(setCurrentFolderId).not.toHaveBeenCalled();
      expect(setActiveView).not.toHaveBeenCalled();
    }
    confirm.mockRestore();
  });
});
