import { describe, expect, it } from 'vitest';
import { getImportFileExtension, isImageImportFile } from '../intelligentImportParts';

describe('intelligentImportParts file helpers', () => {
  it('normalizes extensions and detects supported image files case-insensitively', () => {
    expect(getImportFileExtension('photo.PNG')).toBe('.png');
    expect(isImageImportFile('photo.PNG')).toBe(true);
    expect(isImageImportFile('list.csv')).toBe(false);
  });
});
