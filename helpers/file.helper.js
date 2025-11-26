
const { Buffer } = require("buffer");




const cloudinary = require("cloudinary").v2;

cloudinary.config({
    cloud_name:process.env.CLOUD_NAME,
    api_key:process.env.CLOUD_API_KEY,
    api_secret:process.env.CLOUD_API_SECRET
})



/**
 * Upload file to S3
 * @param {string} filePath - The file path in the S3 bucket
 * @param {Buffer} file - The file buffer
 * @param {string|null} type - The MIME type of the file (optional)
 * @returns {Promise<Object>}
 */
const uploadFile = (filePath, file, type = null) => {
  return new Promise((resolve, reject) => {
    // var AWFUploadFileObject = {
    //   Bucket: process.env.S3_BUCKET,
    //   Key: filePath,
    //   Body: file,
    //   ACL: "public-read",
    // };
    // if (type) {
    //   AWFUploadFileObject["ContentType"] = type;
    // }
    // const command = new PutObjectCommand(AWFUploadFileObject);
    // client.send(command, (err, data) => {
    //   if (err) {
    //     console.error(err);
    //     reject({
    //       status: false,
    //       url: null,
    //     });
    //   } else {
    //     console.log("File uploaded successfully", data);
    //     resolve({
    //       status: true,
    //       url:
    //       "https://copy-leamigo-bucket.s3.ap-south-1.amazonaws.com/" +
    //         filePath,
    //     });
    //   }
    // });

     const base64String = `data:${type || 'application/octet-stream'};base64,${file.toString('base64')}`;
     
     const uploadOptions  = {
        folder:filePath.substring(0,filePath.lastIndexOf('/')) || 'uplaods',
        public_id:filePath.split('/').pop().split('.')[0],
        resource_type: 'auto'
     }


     cloudinary.uploader.upload(base64String, uploadOptions, (err, result) => {
        if(err){
            console.error(err);
            reject({
                status:false,
                url:null
            })
        }else{
            console.log("File uploaded successfully", result);
            resolve({
                status:true,
                url:result.secure_url
            })
        }
     })



  });
};

/**
 * Generate a unique file name
 * @param {string} oldFileName - The original file name
 * @returns {string}
 */
const generateFileName = (oldFileName) => {
  const uniqueFileName = `image_${Date.now()}_${Math.random()
    .toString(36)
    .substring(7)}.${oldFileName.split(".").pop()}`;
  return uniqueFileName;
};

/**
 * Convert Base64 string to file buffer and upload to S3
 * @param {string} base64String - The Base64 encoded image string
 * @param {string} filePath - The file path in the S3 bucket
 * @returns {Promise<Object>}
 */
const uploadBase64File = async (base64String, filePath, name) => {
  return new Promise((resolve, reject) => {
    try {
      // Extract the MIME type and Base64 data
      const matches = base64String.match(/^data:(.+);base64,(.+)$/);
      if (!matches) {
        throw new Error("Invalid Base64 string format");
      }
    //   const mimeType = matches[1]; // MIME type (e.g., image/png)
    //   const base64Data = matches[2]; // Base64 encoded data

    //   // Convert Base64 to Buffer
    //   const fileBuffer = Buffer.from(base64Data, "base64");

    //   // Upload the file
    //   uploadFile(filePath, fileBuffer, mimeType).then(resolve).catch(reject);

    const uploadOptions = {
        folder:filePath.substring(0, filePath.lastIndexOf('/')) || 'uploads',
        public_id:name ? name.split('.')[0] : filePath.split('/').pop().split('.')[0],
        resource_type:'auto'
    }


    cloudinary.uploader.upload(base64String, uploadOptions, (err, result) => {
        if(err){
              console.error("Error uploading to Cloudinary:", err);
              reject({
                status:false,
                url:null,
                error:err.message
              });
        }else{
        console.log("File uploaded successfully", result);
        resolve({
            status:true,
            url:result.secure_url,
        });
        }
    })


    } catch (error) {
      console.error("Error processing Base64 file:", error);
      reject({
        status: false,
        url: null,
        error: error.message,
      });
    }
  });
};

module.exports = { uploadFile, generateFileName, uploadBase64File };
