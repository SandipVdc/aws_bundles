import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedBundles() {
  try {
    // Clear existing bundles
    await prisma.bundle.deleteMany({});

    // Add sample bundles
    const sampleBundles = [
      {
        shop: 'test-shop.myshopify.com',
        title: 'Memorial Day Bundle',
        subtitle: 'Special holiday collection',
        status: 'Active',
        bundleType: 'static',
        labelOption: 'corner',
        customLabel: 'SAVE 20%',
        freeShipping: false,
        freeGiftEnabled: false,
        subscribeEnabled: false,
        percentSavings: 20.0,
        placement: 'selectedProducts',
        selectedItems: JSON.stringify([]),
        colorSettings: JSON.stringify({
          primary: '#FF6B6B',
          secondary: '#4ECDC4',
          accent: '#45B7D1'
        })
      },
      {
        shop: 'test-shop.myshopify.com',
        title: 'Cross Sell AI',
        subtitle: 'AI-powered recommendations',
        status: 'Inactive',
        bundleType: 'ai',
        labelOption: 'corner',
        customLabel: 'AI PICK',
        freeShipping: false,
        freeGiftEnabled: false,
        subscribeEnabled: false,
        percentSavings: 15.0,
        placement: 'allProducts',
        selectedItems: JSON.stringify([]),
        aiStrategies: 'related,trending',
        colorSettings: JSON.stringify({
          primary: '#96CEB4',
          secondary: '#FFEAA7',
          accent: '#DDA0DD'
        })
      },
      {
        shop: 'test-shop.myshopify.com',
        title: 'Frequently Bought Together',
        subtitle: 'Popular combinations',
        status: 'Active',
        bundleType: 'ai',
        labelOption: 'corner',
        customLabel: 'POPULAR',
        freeShipping: true,
        freeGiftEnabled: false,
        subscribeEnabled: false,
        percentSavings: 25.0,
        placement: 'selectedProducts',
        selectedItems: JSON.stringify([]),
        aiStrategies: 'related',
        colorSettings: JSON.stringify({
          primary: '#A8E6CF',
          secondary: '#FF8B94',
          accent: '#FFD3B6'
        })
      },
      {
        shop: 'test-shop.myshopify.com',
        title: 'Featured Set',
        subtitle: 'Curated collection',
        status: 'Active',
        bundleType: 'static',
        labelOption: 'corner',
        customLabel: 'FEATURED',
        freeShipping: false,
        freeGiftEnabled: true,
        freeGiftId: 'gid://shopify/Product/123456789',
        subscribeEnabled: false,
        percentSavings: 30.0,
        placement: 'selectedCollections',
        selectedItems: JSON.stringify([]),
        colorSettings: JSON.stringify({
          primary: '#FFB6C1',
          secondary: '#87CEEB',
          accent: '#DDA0DD'
        })
      }
    ];

    for (const bundle of sampleBundles) {
      await prisma.bundle.create({
        data: bundle
      });
    }

    console.log('Sample bundles seeded successfully!');
  } catch (error) {
    console.error('Error seeding bundles:', error);
  } finally {
    await prisma.$disconnect();
  }
}

seedBundles(); 