import assert from 'node:assert/strict';
import Product from './src/models/Product.js';
import {
  buildProductImages,
  getImageUrl,
  readExistingImages,
} from './src/utils/productImages.js';

let passed = 0;
const check = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}: ${error.message}`);
    process.exitCode = 1;
  }
};

const CLOUD = 'https://res.cloudinary.com/demo/image/upload';

check('new product stores canonical image objects', () => {
  const product = new Product({
    name: 'Shape Test',
    price: 100,
    description: 'shape test',
    category: 'shoes',
    stock: 1,
    images: [{ url: `${CLOUD}/products/a.jpg`, public_id: 'products/a' }],
  });
  const image = product.images[0].toObject();
  assert.deepEqual(Object.keys(image).sort(), ['public_id', 'url']);
  assert.equal(image.public_id, 'products/a');
  assert.equal(getImageUrl(product.images[0]), `${CLOUD}/products/a.jpg`);
});

check('assigning legacy string images casts to canonical objects', () => {
  const product = new Product({
    name: 'Legacy Assign',
    price: 100,
    description: 'legacy assign',
    category: 'shoes',
    stock: 1,
    images: [`${CLOUD}/products/legacy.jpg`],
  });
  assert.deepEqual(
    product.images.map((image) => ({ url: image.url, public_id: image.public_id })),
    [{ url: `${CLOUD}/products/legacy.jpg`, public_id: '' }],
  );
});

check('legacy string images hydrate to canonical objects', () => {
  const product = Product.hydrate({
    _id: '6b237613737a650cc93c8772',
    name: 'Legacy',
    price: 100,
    description: 'legacy',
    category: 'shoes',
    stock: 1,
    images: [`${CLOUD}/products/legacy.jpg`],
    imagePublicIds: ['products/legacy'],
    primaryImage: `${CLOUD}/products/legacy.jpg`,
  });
  assert.equal(product.images[0].url, `${CLOUD}/products/legacy.jpg`);
  assert.equal(product.images[0].public_id, 'products/legacy');
  assert.deepEqual(readExistingImages(product), [
    { url: `${CLOUD}/products/legacy.jpg`, public_id: 'products/legacy' },
  ]);
});

check('buildProductImages preserves legacy IDs and appends uploads', () => {
  const plan = buildProductImages({
    existing: {
      images: [`${CLOUD}/products/keep.jpg`],
      imagePublicIds: ['products/keep'],
      primaryImage: `${CLOUD}/products/keep.jpg`,
    },
    baseProvided: true,
    baseImages: [`${CLOUD}/products/keep.jpg`],
    uploaded: [{ url: `${CLOUD}/products/new.jpg`, publicId: 'products/new' }],
  });
  assert.deepEqual(plan.images, [
    { url: `${CLOUD}/products/keep.jpg`, public_id: 'products/keep' },
    { url: `${CLOUD}/products/new.jpg`, public_id: 'products/new' },
  ]);
  assert.deepEqual(plan.imagePublicIds, ['products/keep', 'products/new']);
  assert.equal(plan.primaryImage, `${CLOUD}/products/keep.jpg`);
  assert.equal(plan.removed.length, 0);
});

check('update of a hydrated legacy document keeps its Cloudinary ID', () => {
  const product = Product.hydrate({
    _id: '6b237613737a650cc93c8773',
    name: 'Legacy Update',
    price: 100,
    description: 'legacy update',
    category: 'shoes',
    stock: 1,
    images: [`${CLOUD}/products/legacy.jpg`],
    imagePublicIds: ['products/legacy'],
    primaryImage: `${CLOUD}/products/legacy.jpg`,
  });
  const plan = buildProductImages({ existing: product, baseProvided: false });
  assert.deepEqual(plan.images, [
    { url: `${CLOUD}/products/legacy.jpg`, public_id: 'products/legacy' },
  ]);
  assert.equal(plan.removed.length, 0);
});

check('buildProductImages reports removed legacy assets', () => {
  const plan = buildProductImages({
    existing: {
      images: [`${CLOUD}/products/old.jpg`],
      imagePublicIds: ['products/old'],
    },
    baseProvided: true,
    baseImages: [],
  });
  assert.equal(plan.removed.length, 1);
  assert.equal(plan.removed[0].publicId, 'products/old');
  assert.equal(plan.primaryImage, '');
});

check('buildProductImages rejects an upload missing public_id', () => {
  assert.throws(
    () =>
      buildProductImages({
        uploaded: [{ url: `${CLOUD}/products/no-id.jpg` }],
      }),
    /missing its Cloudinary URL or public ID/,
  );
});

check('remove-by-URL keeps public ID from the existing document', () => {
  const plan = buildProductImages({
    existing: {
      images: [
        { url: `${CLOUD}/products/one.jpg`, public_id: 'products/one' },
        { url: `${CLOUD}/products/two.jpg`, public_id: 'products/two' },
      ],
      imagePublicIds: ['products/one', 'products/two'],
      primaryImage: `${CLOUD}/products/two.jpg`,
    },
    baseProvided: true,
    baseImages: [`${CLOUD}/products/one.jpg`],
  });
  assert.deepEqual(plan.images, [
    { url: `${CLOUD}/products/one.jpg`, public_id: 'products/one' },
  ]);
  assert.deepEqual(plan.removed, [
    { url: `${CLOUD}/products/two.jpg`, publicId: 'products/two' },
  ]);
  assert.equal(plan.primaryImage, `${CLOUD}/products/one.jpg`);
});

check('readExistingImages accepts both shapes', () => {
  const entries = readExistingImages({
    images: [
      `${CLOUD}/products/a.jpg`,
      { url: `${CLOUD}/products/b.jpg`, public_id: 'products/b' },
    ],
    imagePublicIds: ['products/a'],
  });
  assert.deepEqual(entries.map((entry) => entry.public_id), ['products/a', 'products/b']);
});

console.log(`\n${passed}/9 image-shape unit checks passed`);
