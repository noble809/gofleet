import { carPhotos, indexCarImages, photoView } from './images';

describe('carPhotos', () => {
  it('keeps stored photos', () => {
    expect(carPhotos('range-rover-sport-london', ['/stored.jpg'])).toEqual(['/stored.jpg']);
  });

  it('returns no photos when nothing is stored or dropped in', () => {
    expect(carPhotos('no-such-car')).toEqual([]);
  });

  it('has no known view for a stored photo', () => {
    expect(photoView('/stored.jpg')).toBeUndefined();
  });
});

describe('indexCarImages', () => {
  const dir = '/src/assets/cars';

  it('treats the flat file as the exterior and orders views exterior → interior → boot → dashboard', () => {
    const { photosBySlug, viewByUrl } = indexCarImages(
      { [`${dir}/bmw-ix-lyon.jpg`]: '/ext.jpg' },
      {
        [`${dir}/bmw-ix-lyon/dashboard.webp`]: '/dash.webp',
        [`${dir}/bmw-ix-lyon/Interior.JPG`]: '/int.jpg',
        [`${dir}/bmw-ix-lyon/boot.png`]: '/boot.png',
      },
    );
    expect(photosBySlug.get('bmw-ix-lyon')).toEqual(['/ext.jpg', '/int.jpg', '/boot.png', '/dash.webp']);
    expect(viewByUrl.get('/int.jpg')).toBe('interior');
    expect(viewByUrl.get('/ext.jpg')).toBe('exterior');
  });

  it('uses <slug>/exterior when there is no flat file, and the flat file when there are both', () => {
    const { photosBySlug } = indexCarImages(
      { [`${dir}/polestar-3-paris.jpg`]: '/flat.jpg' },
      {
        [`${dir}/polestar-3-paris/exterior.jpg`]: '/folder-paris.jpg',
        [`${dir}/volvo-xc90-manchester/exterior.jpg`]: '/folder-volvo.jpg',
      },
    );
    expect(photosBySlug.get('polestar-3-paris')).toEqual(['/flat.jpg']);
    expect(photosBySlug.get('volvo-xc90-manchester')).toEqual(['/folder-volvo.jpg']);
  });

  it('ignores files whose name is not a view', () => {
    const { photosBySlug, ignored } = indexCarImages({}, { [`${dir}/bmw-x5-heathrow/interieur.jpg`]: '/x.jpg' });
    expect(photosBySlug.get('bmw-x5-heathrow')).toBeUndefined();
    expect(ignored).toEqual([`${dir}/bmw-x5-heathrow/interieur.jpg`]);
  });
});
