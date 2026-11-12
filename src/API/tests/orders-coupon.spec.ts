import { constants as http } from 'node:http2';
import {
  validateOrder,
  validateProduct,
} from '../../../utils/validators.js';
import { DataProvider } from '../../../utils/data-provider.js';
import {
  orderCreate,
  orderCreateExpected,
} from '../dto/order-create.dto.js';
import { expect, test } from '../fixtures/shop.fixture.js';

const orderProvider = new DataProvider(orderCreate);
const orderExpectedProvider = new DataProvider(orderCreateExpected);

test.describe(
  'API - Orders',
  {
    tag: ['@api', '@e2e', '@orders', '@coupons', '@allure.label.layer:api'],
  },
  () => {
    test('Order with a percent coupon is discounted and reserves stock', async ({
      shop,
    }) => {
      // Arrange: the customer, product and coupon come from the fixture
      const { api, customer, product, coupon } = shop;
      const orderRequest = orderProvider.getData('DEFAULT_ORDER_CREATE', {
        productId: product.id,
        couponCode: coupon.code,
      });
      const expectedOrder = orderExpectedProvider.getData(
        'DEFAULT_ORDER_CREATE',
        {
          userId: customer.id,
          productId: product.id,
          couponCode: coupon.code,
        },
      );

      // Act
      const orderResponse = await test.step(
        'Create an order of 2 items with the coupon',
        () => api.createOrder(customer.token, orderRequest),
      );
      const productResponse = await test.step('Read the product back', () =>
        api.getProduct(product.id),
      );

      // Assert
      await test.step('Order is created and matches the Order contract', async () => {
        expect(orderResponse.status, orderResponse.text).toBe(
          http.HTTP_STATUS_CREATED,
        );
        expect(
          validateOrder(orderResponse.data),
          JSON.stringify(validateOrder.errors, null, 2),
        ).toBe(true);
      });

      await test.step('Prices reflect the coupon', async () => {
        // toMatchObject checks the length of items too: exactly one line is expected
        expect(orderResponse.data).toMatchObject(expectedOrder);
      });

      await test.step('Stock of the product is reserved', async () => {
        expect(productResponse.status, productResponse.text).toBe(
          http.HTTP_STATUS_OK,
        );
        expect(
          validateProduct(productResponse.data),
          JSON.stringify(validateProduct.errors, null, 2),
        ).toBe(true);
        expect(productResponse.data.stock, '5 in stock minus 2 ordered').toBe(3);
      });
    });
  },
);
