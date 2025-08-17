import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as COS from 'cos-nodejs-sdk-v5';
import { Stream } from 'stream';

@Injectable()
export class TencentCloudCosService {
  private readonly cos: COS;
  private readonly bucket: string;
  private readonly region: string;

  constructor(private readonly configService: ConfigService) {
    const secretId = this.configService.get<string>('TENCENTCLOUDSECRETID');
    const secretKey = this.configService.get<string>('TENCENTCLOUDSECRETKEY');
    
    if (!secretId || !secretKey) {
      throw new Error('腾讯云COS密钥配置不完整');
    }

    this.cos = new COS({
      SecretId: secretId,
      SecretKey: secretKey,
    });
    
    this.bucket = this.configService.get<string>('BUCKET');
    this.region = this.configService.get<string>('REGION');
    
    if (!this.bucket || !this.region) {
      throw new Error('腾讯云COS桶配置不完整');
    }
  }

  /**
   * 上传文件到腾讯云cos
   * @param file 需要上传到cos的文件
   * @param key 上传的路径,比如/avatar/1000.webp
   * @returns
   */
  async create(file: Buffer | string | Stream, key: string) {
    const params: COS.PutObjectParams = {
      Bucket: this.bucket, // 桶名称
      Region: this.region, // 桶的所属地域
      Body: file, // 上传的文件二进制流
      Key: key, // 文件在桶中的存储path，以及存储名称
    };
    try {
      const res = await this.cos.putObject(params);
      return res.Location;
    } catch (error) {
      console.log(error);
      await this.remove(key);
    }
  }

  /**
   * 从腾讯云cos下载文件
   * @param key 需要下载文件的路径,比如/video/1000.mp4
   * @returns Buffer
   */
  async get(key: string): Promise<Buffer> {
    const params: COS.GetObjectParams = {
      Bucket: this.bucket, // 桶名称
      Region: this.region, // 桶的所属地域
      Key: key, // 文件在桶中的存储path
    };
    try {
      const res = await this.cos.getObject(params);
      return res.Body as Buffer;
    } catch (error) {
      console.log('下载文件失败:', error);
      throw error;
    }
  }

  /**
   * 列出指定前缀的所有文件
   * @param prefix 文件前缀，比如 'posts/123456/'
   * @returns 文件列表
   */
  async listObjects(prefix: string) {
    const params = {
      Bucket: this.bucket,
      Region: this.region,
      Prefix: prefix,
      MaxKeys: 1000, // 一次最多获取1000个文件
    };
    
    try {
      const res = await this.cos.getBucket(params);
      return res.Contents || [];
    } catch (error) {
      console.log('列出文件失败:', error);
      throw error;
    }
  }

  /**
   * 批量删除文件
   * @param keys 要删除的文件key数组
   * @returns 删除结果
   */
  async deleteMultipleObjects(keys: string[]) {
    if (keys.length === 0) {
      return { message: '没有文件需要删除' };
    }

    const params = {
      Bucket: this.bucket,
      Region: this.region,
      Objects: keys.map(key => ({ Key: key })),
      Quiet: false, // 返回删除结果
    };

    try {
      const res = await this.cos.deleteMultipleObject(params);
      return res;
    } catch (error) {
      console.log('批量删除文件失败:', error);
      throw error;
    }
  }

  /**
   * 删除指定前缀的所有文件（相当于删除文件夹）
   * @param prefix 文件前缀，比如 'posts/123456/'
   * @returns 删除结果
   */
  async deleteByPrefix(prefix: string) {
    try {
      // 1. 先列出所有匹配前缀的文件
      const objects = await this.listObjects(prefix);
      
      if (objects.length === 0) {
        return { message: `没有找到前缀为 ${prefix} 的文件` };
      }

      // 2. 提取文件key
      const keys = objects.map(obj => obj.Key);
      
      // 3. 批量删除
      const deleteResult = await this.deleteMultipleObjects(keys);
      
      return {
        message: `成功删除 ${keys.length} 个文件`,
        deletedCount: keys.length,
        deletedFiles: keys,
        deleteResult
      };
    } catch (error) {
      console.log('按前缀删除文件失败:', error);
      throw error;
    }
  }

  /**
   * 删除腾讯云cos上的文件
   * @param key 需要删除文件的路径,比如/avatar/1000.webp
   * @returns
   */
  async remove(key: string) {
    const params: COS.DeleteObjectParams = {
      Bucket: this.bucket, // 桶名称
      Region: this.region, // 桶的所属地域
      Key: key, // 文件在桶中的存储path，以及存储名称
    };
    const res = await this.cos.deleteObject(params);
    return res;
  }
}
