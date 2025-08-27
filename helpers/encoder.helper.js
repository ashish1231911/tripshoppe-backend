var CryptoJS = require("crypto-js");

const key= "secretkey124";


function encryptString(text) {
    const ciphertext = CryptoJS.AES.encrypt(text, key).toString();
    return encodeURIComponent(ciphertext);
}

// Decrypt a string

function decryptString(ciphertext) {
  const formattedCiphertext = ciphertext.replace(/ /g, "+");
  const decodedCipher = decodeURIComponent(formattedCiphertext);
  const bytes = CryptoJS.AES.decrypt(decodedCipher, key);
  return bytes.toString(CryptoJS.enc.Utf8);
}


// Encrypt an array

function encryptArray(array){
    const ciphertext = CryptoJS.AES.encrypt(
        JSON.stringify(array), key
    ).toString();
    return encodeURIComponent(ciphertext);
}


// Decrypt an array

function decryptArray(ciphertext){
    const decodedCipher = decodeURIComponent(ciphertext);
    const bytes = CryptoJS.AES.decrypt(decodedCipher, key);
    const decryptedText = bytes.toString(CryptoJS.enc.Utf8);
    return JSON.parse(decryptedText);
}


module.exports ={
    encryptString,
    encryptArray,
    decryptString,
    decryptArray    
}