const OSS = require('ali-oss')
const { globby } = require('globby')
const path = require('path')
const fs = require('fs')
const mime = require('mime-types')

async function main() {
  const accessKeyId = process.env.ALI_ID
  const accessKeySecret = process.env.ALI_SECRET
  const region = process.env.ALI_REGION || 'oss-cn-hangzhou'
  const bucket = process.env.ALI_BUCKET
  if (!accessKeyId || !accessKeySecret || !bucket) {
    console.error('Missing env ALI_ID/ALI_SECRET/ALI_BUCKET')
    process.exit(1)
  }
  const client = new OSS({ region, accessKeyId, accessKeySecret })
  try {
    await client.putBucket(bucket)
  } catch (_) {}
  client.useBucket(bucket)
  try {
    await client.putBucketACL(bucket, 'public-read')
  } catch (_) {}
  try {
    const policy = {
      Version: '1',
      Statement: [
        {
          Action: ['oss:GetObject'],
          Effect: 'Allow',
          Principal: ['*'],
          Resource: [`acs:oss:*:*:${bucket}/*`]
        }
      ]
    }
    await client.putBucketPolicy(bucket, JSON.stringify(policy))
  } catch (_) {}
  const cwd = path.resolve(process.cwd())
  const patterns = [
    '**/*',
    '!node_modules/**',
    '!.git/**',
    '!.github/**',
    '!**/*.exe'
  ]
  const files = await globby(patterns, { cwd, dot: false })
  for (const rel of files) {
    const filePath = path.join(cwd, rel)
    const stat = fs.statSync(filePath)
    if (!stat.isFile()) continue
    const key = rel.replace(/\\/g, '/')
    const ct = mime.lookup(filePath) || 'application/octet-stream'
    await client.put(key, filePath, { headers: { 'Content-Type': ct } })
    process.stdout.write(`Uploaded ${key}\n`)
  }
  console.log('Upload completed')
}

main().catch(e => {
  console.error(e && e.message ? e.message : e)
  process.exit(1)
})
