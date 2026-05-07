import cloudinary from '../lib/cloudinary'

export const mediaService = {
  signUpload(folder: string, publicId?: string) {
    const timestamp = Math.round(new Date().getTime() / 1000)
    const params: any = {
      timestamp,
      folder,
    }
    if (publicId) {
      params.public_id = publicId
    }

    const signature = cloudinary.utils.api_sign_request(
      params,
      process.env.CLOUDINARY_API_SECRET!
    )

    return {
      signature,
      timestamp,
      apiKey: process.env.CLOUDINARY_API_KEY,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      folder,
      publicId,
    }
  }
}
