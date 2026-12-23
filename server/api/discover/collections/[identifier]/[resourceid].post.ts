const CLICKS_PER_MINUTE = 60;
const CLICKS_PER_RESOURCE_PER_DAY = 10;

export default defineEventHandler(async (event) => {
  const ip = getClientIP(event);

  // Needs no account, so limit by IP before touching the database
  rateLimit(event, {
    key: `click:ip:${ip}`,
    limit: CLICKS_PER_MINUTE,
    windowMs: 60 * 1000,
  });

  const { identifier, resourceid } = event.context.params as {
    identifier: string;
    resourceid: string;
  };

  const versionId = parseInt(identifier);

  const version = await prisma.version.findUnique({
    include: { Resource: true },
    where: { id: versionId, published: true },
  });

  if (!version) {
    throw createError({ message: "Collection not found", statusCode: 404 });
  }

  // Check if the resource id is part of the collection
  const resource = version.Resource.find(
    (resource) => resource.id === resourceid,
  );

  if (!resource) {
    throw createError({ message: "Resource not found", statusCode: 404 });
  }

  // Stops one visitor inflating a resource's count. More than one is allowed,
  // because people at the same institution can share an IP.
  rateLimit(event, {
    key: `click:resource:${resource.id}:ip:${ip}`,
    limit: CLICKS_PER_RESOURCE_PER_DAY,
    windowMs: 24 * 60 * 60 * 1000,
  });

  // update the click count
  await prisma.resource.update({
    data: {
      clicks: {
        increment: 1,
      },
    },
    where: { id: resource.id },
  });

  return { statusCode: 200 };
});
