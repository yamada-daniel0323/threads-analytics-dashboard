import React from 'react';
import { BookmarkIcon } from '../../../ui/Icons/index';

interface ProfileCardProps {
  name: string;
  username: string;
  followers: number;
  posts: number;
  avatar: string;
  isBookmarked: boolean;
  onBookmark: () => void;
}

const ProfileCard: React.FC<ProfileCardProps> = ({ 
  name, 
  username, 
  followers, 
  posts, 
  avatar, 
  isBookmarked, 
  onBookmark 
}) => (
  <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
    <div className="flex items-start justify-between mb-4">
      <div className="flex items-center">
        <img 
          src={avatar} 
          alt={name} 
          className="w-12 h-12 rounded-full mr-3"
        />
        <div>
          <h3 className="font-semibold text-gray-900">{name}</h3>
          <p className="text-gray-600">@{username}</p>
        </div>
      </div>
      <button
        onClick={onBookmark}
        className={`p-2 rounded-full transition-colors ${
          isBookmarked ? 'text-primary bg-primary-50' : 'text-gray-400 hover:text-primary'
        }`}
      >
        <BookmarkIcon className="w-5 h-5" />
      </button>
    </div>
    <div className="flex justify-between text-sm text-gray-600">
      <span>{followers.toLocaleString()} フォロワー</span>
      <span>{posts.toLocaleString()} 投稿</span>
    </div>
  </div>
);

export default ProfileCard;