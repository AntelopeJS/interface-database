import { expect } from "chai";
import { Schema } from "..";

import { getUniqueOrders, Order } from "./datasets/orders";
import { InsertChecked } from "./helpers/insert-checked";

const tableName = "test-table";
const schema = new Schema<{ [tableName]: Order }>("test-group-operations", {
  [tableName]: Order,
});
const table = schema.instance("default").table(tableName);

const testData = getUniqueOrders();
const expressOrders = testData.filter(
  (order) => order.deliveryType === "express",
);
const standardOrders = testData.filter(
  (order) => order.deliveryType === "standard",
);

function expectDeliveryGroups<G extends { deliveryType?: string }>(
  result: G[],
) {
  expect(result).to.be.an("array");
  const expectedGroupCount = new Set(
    testData.map((order) => order.deliveryType),
  ).size;
  expect(result).to.have.lengthOf(expectedGroupCount);
  return {
    expressGroup: result.find((item) => item.deliveryType === "express"),
    standardGroup: result.find((item) => item.deliveryType === "standard"),
  };
}

describe("Group Operations", () => {
  before(async () => {
    await schema.createInstance("default").run();
    await table.delete().run();
  });

  after(async () => {
    await table.delete().run();
    await schema.destroyInstance("default").run();
  });

  it("Insert Test Data", InsertTestData);
  it("Group by Delivery Type with Simple Count", GroupByDeliveryTypeWithCount);
  it(
    "Group by Delivery Type with the Sum of a Mapped Field",
    GroupByDeliveryTypeWithMappedSum,
  );
  it(
    "Group by Delivery Type with the Sum of a Field",
    GroupByDeliveryTypeWithSum,
  );
  it("Group by Delivery Type with Average", GroupByDeliveryTypeWithAverage);
  it(
    "Group by Payment Status with Multiple Aggregations",
    GroupByPaymentStatusWithMultipleAggregations,
  );
  it("Group with Distinct in Callback", GroupWithDistinctInCallback);
  it("Group with Min and Max", GroupWithMinAndMax);
});

async function InsertTestData() {
  await InsertChecked(table.insert(testData), testData.length);
}

async function GroupByDeliveryTypeWithCount() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      orderCount: stream.count(),
      totalOrders: stream.map((row) => row.key("orderId")).count(),
    }))
    .run();

  const { expressGroup, standardGroup } = expectDeliveryGroups(result);

  expect(expressGroup?.orderCount).to.equal(expressOrders.length);
  expect(standardGroup?.orderCount).to.equal(standardOrders.length);
  expect(expressGroup?.totalOrders).to.equal(expressOrders.length);
  expect(standardGroup?.totalOrders).to.equal(standardOrders.length);
}

async function GroupByDeliveryTypeWithMappedSum() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      totalAmount: stream.map((row) => row.key("totalAmount")).sum(),
    }))
    .run();

  const { expressGroup, standardGroup } = expectDeliveryGroups(result);

  const expectedExpressAmount = expressOrders.reduce(
    (sum, order) => sum + order.totalAmount,
    0,
  );
  const expectedStandardAmount = standardOrders.reduce(
    (sum, order) => sum + order.totalAmount,
    0,
  );
  expect(expressGroup?.totalAmount).to.equal(expectedExpressAmount);
  expect(standardGroup?.totalAmount).to.equal(expectedStandardAmount);
}

async function GroupByDeliveryTypeWithSum() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      totalAmount: stream.sum("totalAmount"),
    }))
    .run();

  const { expressGroup, standardGroup } = expectDeliveryGroups(result);

  const expectedExpressAmount = expressOrders.reduce(
    (sum, order) => sum + order.totalAmount,
    0,
  );
  const expectedStandardAmount = standardOrders.reduce(
    (sum, order) => sum + order.totalAmount,
    0,
  );
  expect(expressGroup?.totalAmount).to.equal(expectedExpressAmount);
  expect(standardGroup?.totalAmount).to.equal(expectedStandardAmount);
}

async function GroupByDeliveryTypeWithAverage() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      totalOrders: stream.count(),
      averageAmount: stream.avg("totalAmount"),
    }))
    .run();

  const { expressGroup, standardGroup } = expectDeliveryGroups(result);

  expect(expressGroup?.totalOrders).to.equal(expressOrders.length);
  expect(standardGroup?.totalOrders).to.equal(standardOrders.length);
  expect(expressGroup?.averageAmount).to.be.closeTo(
    expressOrders.reduce((sum, order) => sum + order.totalAmount, 0) /
      expressOrders.length,
    0.01,
  );
  expect(standardGroup?.averageAmount).to.be.closeTo(
    standardOrders.reduce((sum, order) => sum + order.totalAmount, 0) /
      standardOrders.length,
    0.01,
  );
}

async function GroupByPaymentStatusWithMultipleAggregations() {
  const result = await table
    .group("isPaid", (stream, group) => ({
      isPaid: group,
      orderCount: stream.count(),
      totalRevenue: stream.sum("totalAmount"),
    }))
    .run();

  expect(result).to.be.an("array");
  const expectedGroupCount = new Set(testData.map((order) => order.isPaid))
    .size;
  expect(result).to.have.lengthOf(expectedGroupCount);

  const paidGroup = result.find((item) => item.isPaid === true);
  const unpaidGroup = result.find((item) => item.isPaid === false);

  const expectedPaidCount = testData.filter(
    (order) => order.isPaid === true,
  ).length;
  const expectedUnpaidCount = testData.filter(
    (order) => order.isPaid === false,
  ).length;

  expect(paidGroup?.orderCount).to.equal(expectedPaidCount);
  expect(unpaidGroup?.orderCount).to.equal(expectedUnpaidCount);

  const expectedPaidRevenue = testData
    .filter((order) => order.isPaid === true)
    .reduce((sum, order) => sum + order.totalAmount, 0);
  const expectedUnpaidRevenue = testData
    .filter((order) => order.isPaid === false)
    .reduce((sum, order) => sum + order.totalAmount, 0);

  expect(paidGroup?.totalRevenue).to.equal(expectedPaidRevenue);
  expect(unpaidGroup?.totalRevenue).to.equal(expectedUnpaidRevenue);
}

async function GroupWithDistinctInCallback() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      paidStates: stream.distinct("isPaid"),
    }))
    .run();

  const { expressGroup, standardGroup } = expectDeliveryGroups(result);

  expect(expressGroup?.paidStates).to.have.members([true, false]);
  expect(standardGroup?.paidStates).to.have.members([true, false]);
}

async function GroupWithMinAndMax() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      minAmount: stream.min("totalAmount"),
      maxAmount: stream.max("totalAmount"),
    }))
    .run();

  const { expressGroup, standardGroup } = expectDeliveryGroups(result);

  const expectedExpressMin = Math.min(
    ...expressOrders.map((o) => o.totalAmount),
  );
  const expectedExpressMax = Math.max(
    ...expressOrders.map((o) => o.totalAmount),
  );
  expect(expressGroup?.minAmount).to.equal(expectedExpressMin);
  expect(expressGroup?.maxAmount).to.equal(expectedExpressMax);

  const expectedStdMin = Math.min(...standardOrders.map((o) => o.totalAmount));
  const expectedStdMax = Math.max(...standardOrders.map((o) => o.totalAmount));
  expect(standardGroup?.minAmount).to.equal(expectedStdMin);
  expect(standardGroup?.maxAmount).to.equal(expectedStdMax);
}
