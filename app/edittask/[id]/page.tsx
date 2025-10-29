"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { firebasedb } from "@/lib/firebaseConfig";
import logo from "../../../assets/logo.png";
import { supabase } from "@/lib/supabaseClient";

type Task = {
  id: string;
  title: string;
  detail: string;
  iscompleted: boolean;
  image_url: string;
  created_at: string;
  update_at: string;
};

export default function EditTaskPage() {
  const router = useRouter();
  const params = useParams();
  const taskId = params?.id as string;

  const [title, setTitle] = useState<string>("");
  const [detail, setDetail] = useState<string>("");
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [originalImageUrl, setOriginalImageUrl] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [newImagePreview, setNewImagePreview] = useState<string>("");

  useEffect(() => {
    async function fetchTask() {
      try {
        if (!taskId) {
          alert("ไม่พบ Task ID");
          router.push("/alltask");
          return;
        }

        const taskRef = doc(firebasedb, "task", taskId);
        const taskSnap = await getDoc(taskRef);

        if (taskSnap.exists()) {
          const taskData = taskSnap.data() as Task;
          setTitle(taskData.title || "");
          setDetail(taskData.detail || "");
          setIsComplete(taskData.iscompleted || false);
          setImageUrl(taskData.image_url || "");
          setOriginalImageUrl(taskData.image_url || "");
        } else {
          alert("ไม่พบข้อมูลงาน");
          router.push("/alltask");
        }
      } catch (error) {
        console.error("Error fetching task:", error);
        alert("เกิดข้อผิดพลาดในการโหลดข้อมูล");
      } finally {
        setLoading(false);
      }
    }
    fetchTask();
  }, [taskId, router]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setNewImageFile(file);
      const previewUrl = URL.createObjectURL(file);
      setNewImagePreview(previewUrl);
    }
  };

  const handleRemoveNewImage = () => {
    setNewImageFile(null);
    if (newImagePreview) {
      URL.revokeObjectURL(newImagePreview);
      setNewImagePreview("");
    }
  };

  const handleRemoveOldImage = async () => {
    if (!originalImageUrl) return;
    const confirmDelete = confirm("คุณต้องการลบรูปภาพเก่าหรือไม่?");
    if (!confirmDelete) return;

    try {
      // Extract filename from Supabase URL
      const urlParts = originalImageUrl.split("/");
      const fileName = urlParts[urlParts.length - 1];

      // Delete from Supabase Storage
      const { error: deleteError } = await supabase.storage
        .from("task_bk")
        .remove([fileName]);

      if (deleteError) {
        console.error("Error deleting from storage:", deleteError);
        alert("เกิดข้อผิดพลาดในการลบรูปภาพ: " + deleteError.message);
        return;
      }

      // Update Firebase Firestore (not Supabase table)
      const taskRef = doc(firebasedb, "task", taskId);
      await updateDoc(taskRef, {
        image_url: "",
        update_at: new Date().toISOString(),
      });

      alert("ลบรูปภาพเรียบร้อยแล้ว");
      setImageUrl("");
      setOriginalImageUrl("");
    } catch (error) {
      console.error("Unexpected error:", error);
      alert("เกิดข้อผิดพลาดที่ไม่คาดคิด");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert("กรุณากรอกชื่องาน");
      return;
    }
    setIsSubmitting(true);

    try {
      let finalImageUrl = imageUrl;

      // Upload new image if selected
      if (newImageFile) {
        const timestamp = Date.now();
        const fileName = `${timestamp}_${newImageFile.name}`;

        // Upload to Supabase Storage
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("task_bk")
          .upload(fileName, newImageFile, {
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadError) {
          throw new Error("Failed to upload image: " + uploadError.message);
        }

        // Get public URL from Supabase
        const { data: urlData } = supabase.storage
          .from("task_bk")
          .getPublicUrl(fileName);

        finalImageUrl = urlData.publicUrl;

        // Delete old image if exists and different from new one
        if (originalImageUrl && originalImageUrl !== finalImageUrl) {
          try {
            const urlParts = originalImageUrl.split("/");
            const oldFileName = urlParts[urlParts.length - 1];

            await supabase.storage.from("task_bk").remove([oldFileName]);
          } catch (error) {
            console.error("Error deleting old image:", error);
            // Continue even if delete fails
          }
        }
      }

      // Update task in Firebase Firestore
      const taskRef = doc(firebasedb, "task", taskId);
      await updateDoc(taskRef, {
        title: title,
        detail: detail,
        iscompleted: isComplete,
        image_url: finalImageUrl,
        update_at: new Date().toISOString(),
      });

      alert("บันทึกการแก้ไขสำเร็จ");
      router.push("/alltask");
    } catch (error) {
      console.error("Error updating task:", error);
      alert("เกิดข้อผิดพลาดในการบันทึกข้อมูล: " + (error as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-xl">กำลังโหลดข้อมูลงาน...</div>
    );
  }

  return (
    <div className="flex flex-col w-10/12 mx-auto min-h-screen pb-10">
      <div className="flex flex-col items-center mt-20">
        <Image src={logo} alt="Logo" width={150} height={150} />
        <h1 className="text-2xl font-bold mt-5">Manage Task App</h1>
        <h1 className="text-2xl font-bold">แก้ไขงานที่ต้องทำ</h1>
      </div>

      <div className="flex flex-col justify-center mt-10 border border-gray-400 rounded-xl p-10">
        <h1 className="text-xl font-bold text-center">แก้ไขงาน</h1>
        <form onSubmit={handleSubmit}>
          <div className="flex flex-col mt-5">
            <label className="text-lg font-bold">งานที่ทำ</label>
            <input
              className="border border-gray-300 rounded-lg p-2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="ระบุชื่องาน"
              required
            />
          </div>

          <div className="flex flex-col mt-5">
            <label className="text-lg font-bold">รายละเอียดงานที่ทำ</label>
            <textarea
              className="border border-gray-300 rounded-lg p-2"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="ระบุรายละเอียด"
              rows={4}
            />
          </div>

          <div className="flex flex-col mt-5">
            <label className="text-lg font-bold">รูปภาพ</label>

            {imageUrl && !newImagePreview && (
              <div className="mt-3 flex flex-col">
                <img
                  src={imageUrl}
                  alt={title}
                  className="w-40 h-40 object-cover rounded-lg border"
                />
                <button
                  type="button"
                  onClick={handleRemoveOldImage}
                  className="bg-red-500 hover:bg-red-700 text-white font-bold py-1 px-3 rounded mt-2 w-40"
                >
                  ลบรูปเก่า
                </button>
              </div>
            )}

            {newImagePreview && (
              <div className="mt-3 flex flex-col">
                <p className="text-sm text-green-600 mb-2">รูปใหม่:</p>
                <img
                  src={newImagePreview}
                  alt="Preview"
                  className="w-40 h-40 object-cover rounded-lg border"
                />
                <button
                  type="button"
                  onClick={handleRemoveNewImage}
                  className="bg-red-500 hover:bg-red-700 text-white font-bold py-1 px-3 rounded mt-2 w-40"
                >
                  ลบรูปใหม่
                </button>
              </div>
            )}

            <div className="mt-3">
              <label
                htmlFor="image-upload"
                className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded cursor-pointer inline-block"
              >
                {imageUrl || newImagePreview ? "เปลี่ยนรูปภาพ" : "เลือกรูปภาพ"}
              </label>
              <input
                id="image-upload"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </div>

            {!imageUrl && !newImagePreview && (
              <p className="text-gray-500 mt-2">ไม่มีรูปภาพ</p>
            )}
          </div>

          <div className="flex items-center mt-5">
            <label className="text-lg font-bold">สถานะงาน</label>
            <select
              className="border border-gray-300 rounded-lg p-2 ml-3"
              value={isComplete ? "complete" : "incomplete"}
              onChange={(e) => setIsComplete(e.target.value === "complete")}
            >
              <option value="incomplete">Incomplete</option>
              <option value="complete">Complete</option>
            </select>
          </div>

          <div className="flex justify-center mt-10">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`${
                isSubmitting
                  ? "bg-gray-400 cursor-not-allowed"
                  : "bg-green-500 hover:bg-green-700"
              } text-white font-bold py-3 px-4 rounded`}
            >
              {isSubmitting ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
            </button>
          </div>
        </form>
      </div>

      <div className="flex justify-center mt-10">
        <Link href="/alltask" className="text-blue-500 font-bold">
          {"<"} กลับไปดูงานทั้งหมด
        </Link>
      </div>
    </div>
  );
}
